// ============================================================================
// supabase/functions/ai-lab-run/index.ts
//
// AI Lab, Experiment 001 (docs/ai-lab/design.md). Answers ONE question with
// a model + prompt version, using FixtureShark tools, and records everything:
// the run, every tool call and the exact data returned, tokens and cost,
// ground truth captured now (benchmark questions), and automatic checks.
//
//   POST { question?: string, question_id?: string, model?: string,
//          prompt_id?: string, batch_id?: number }
//
// Callers: a signed-in admin (the /admin/ai-lab page), or a holder of the
// internal run token stored in ai_lab_settings (the batch queue,
// ai_lab_process_queue(), and testing), or anyone with { mode: "public" }
// (Ask the Shark on /ask, 2 Dec 2026): fixed model and prompt, admitted by
// public.ask_public_admit (per-visitor and spend caps), logged with
// channel 'public', and answered with a trimmed response. The
// Anthropic key never leaves this function (secret ANTHROPIC_API_KEY).
//
// Structure: provider adapters (only Anthropic so far) behind one interface;
// the tool loop, tools and grading are provider-independent.
// ============================================================================
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "jsr:@supabase/supabase-js@2";

// v2 (11 Oct 2026): ranking tools (compare_fixture_runs, best_fpl_combination,
// compare_fpl_players), so comparisons are computed rather than done by the model.
// v3 (1 Dec 2026): the user's own FPL team (get_fpl_team, fpl_transfer_options).
// v4 (2 Dec 2026): captain_options (simulated ranges, the best few options) and
// link_pages (the site pages that go deeper), shown to visitors as a card.
// v5 (2 Dec 2026): best_fpl_xi (your 15, or everyone regardless of price) and
// optimal_fpl_squad (the site's Optimiser within a budget), shown as a team card.
const TOOLSET_VERSION = "ai_tools_v7";

/** Public Ask answer cache key: the question lower-cased with punctuation
 * dropped (as private.ask_question_key). An FPL team ID stays in it, so a
 * team answer is only reused for that team. */
function askKey(q: string): string {
  return q.toLowerCase().replace(/[^\p{L}\p{N}£]+/gu, " ").trim();
}
const MAX_ROUNDS = 8;
// The model's thinking counts against max_tokens (see evals/fpl incidents, 11 Oct).
const MAX_TOKENS = 8000;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-ai-lab-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ---------------------------------------------------------------- models
// USD per million tokens (platform.claude.com pricing, checked 2026-09-26).
const MODELS: Record<string, { provider: "anthropic"; in: number; out: number; cacheRead: number; cacheWrite: number }> = {
  "claude-sonnet-5": { provider: "anthropic", in: 2, out: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  "claude-opus-5-5": { provider: "anthropic", in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-haiku-4-5-20251001": { provider: "anthropic", in: 1, out: 5, cacheRead: 0.1, cacheWrite: 1.25 },
};
const DEFAULT_MODEL = "claude-sonnet-5";

// ---------------------------------------------------------------- tools
// Provider-neutral definitions (JSON Schema). The descriptions are part of
// what the model reads, so changing them means a new TOOLSET_VERSION.
type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };
const str = (description: string) => ({ type: "string", description });
const int = (description: string) => ({ type: "integer", description });
const num = (description: string) => ({ type: "number", description });

const TOOLS: ToolSpec[] = [
  { name: "find_entity", description: "Look up a team, competition or FPL player by name. Returns the matching entity, or candidates when the name is ambiguous.",
    parameters: { type: "object", properties: { name: str("Name as the user wrote it"), kind: { type: "string", enum: ["any", "team", "competition", "player"] } }, required: ["name"] } },
  { name: "get_fixtures", description: "Upcoming (not yet played) fixtures for a team and/or competition, soonest first. Kick-off times are UK local time. Use get_results for played matches.",
    parameters: { type: "object", properties: { team: str("Team name"), competition: str("Competition name or code, e.g. Premier League"), from_date: str("YYYY-MM-DD, default today"), to_date: str("YYYY-MM-DD"), limit: int("Default 5, max 20") } } },
  { name: "get_results", description: "Played matches with full-time and half-time scores, most recent first. Can filter by team, opponent (head-to-head), competition, season and venue.",
    parameters: { type: "object", properties: { team: str("Team name"), opponent: str("Opponent name, for head-to-head"), competition: str("Competition name or code"), season: str("e.g. 2025/26, 'current' or 'last'; needs competition"), venue: { type: "string", enum: ["any", "home", "away"] }, limit: int("Default 10, max 50") } } },
  { name: "get_league_table", description: "League table for a competition and season, including any points deductions.",
    parameters: { type: "object", properties: { competition: str("Competition name or code"), season: str("e.g. 2025/26; default current") }, required: ["competition"] } },
  { name: "get_competition_summary", description: "Season totals for a competition: matches played, total goals, goals per game, home/draw/away results.",
    parameters: { type: "object", properties: { competition: str("Competition name or code"), season: str("e.g. 2025/26; default current") }, required: ["competition"] } },
  { name: "get_fpl_players", description: "Official Fantasy Premier League data for players: price, points, minutes, goals, assists, xG, defensive contribution points, availability status and news. Current season by default; past seasons give final totals.",
    parameters: { type: "object", properties: { player: str("Player name"), team: str("Team name"), position: { type: "string", enum: ["GK", "DEF", "MID", "FWD"] }, season: str("e.g. 2025/26, 'last'; default current"), availability: { type: "string", enum: ["any", "injured_doubtful_or_suspended", "not_available"] }, sort_by: { type: "string", enum: ["total_points", "price", "minutes", "goals", "assists", "expected_goals", "goals_minus_xg", "defensive_contribution_points", "selected_by_percent"] }, limit: int("Default 10, max 30") } } },
  { name: "get_fpl_projections", description: "FixtureShark's projected FPL points (model estimates, not FPL data) for the next gameweek by default, summed over one or more gameweeks. Filters: player, team, position, max price.",
    parameters: { type: "object", properties: { gameweek: int("Starting gameweek; default next"), gameweeks: int("How many gameweeks to sum, default 1, max 6"), player: str("Player name"), team: str("Team name"), position: { type: "string", enum: ["GK", "DEF", "MID", "FWD"] }, max_price: { type: "number", description: "Maximum price in £m" }, limit: int("Default 10, max 30") } } },
  { name: "get_club_accounts", description: "Published statutory accounts for a club from Companies House filings: revenue (matchday, broadcast, commercial), staff costs, profit, cash, borrowings. Set include_sources to get the filing and the original figure for each metric.",
    parameters: { type: "object", properties: { team: str("Club name"), years: int("How many most recent years, default 1, max 10"), include_sources: { type: "boolean" } }, required: ["team"] } },
  { name: "get_tv_listings", description: "UK TV and streaming listings for upcoming fixtures: broadcaster, service, whether free or subscription, and confirmed not-televised games (including the Saturday 3pm blackout).",
    parameters: { type: "object", properties: { team: str("Team name"), from_date: str("YYYY-MM-DD"), to_date: str("YYYY-MM-DD"), limit: int("Default 5, max 20") } } },
  { name: "get_data_status", description: "What FixtureShark covers (competitions and seasons) and when each kind of data was last updated.",
    parameters: { type: "object", properties: {} } },
  { name: "compare_fixture_runs", description: "Compare Premier League teams' fixtures over a range of gameweeks: average FPL FDR, market-implied and Dixon-Coles goals for and against, each team's rank on each, and a leaders object naming the easiest/hardest FDR and best/weakest attack and defence. Use this for any question about which team has the best, easiest or hardest fixtures; quote its leaders instead of comparing teams yourself.",
    parameters: { type: "object", properties: { teams: { type: "array", items: { type: "string" }, description: "Team names; omit for all 20" }, from_gameweek: int("Default next gameweek"), to_gameweek: int("Default from_gameweek + 3; at most 10 gameweeks") } } },
  { name: "best_fpl_combination", description: "The best 2 or 3 FPL players within a total budget by FixtureShark projected points, found by an exact search, with the two runners-up. Use this for any 'best pair/trio for £Xm' question instead of adding players up yourself.",
    parameters: { type: "object", properties: { max_total_price: { type: "number", description: "Total budget in £m (required)" }, count: int("2 or 3, default 2"), position: { type: "string", enum: ["GK", "DEF", "MID", "FWD"] }, gameweek: int("Starting gameweek; default next"), gameweeks: int("How many gameweeks to sum, default 1, max 6") }, required: ["max_total_price"] } },
  { name: "compare_fpl_players", description: "Compare 2-6 named FPL players side by side: projected points, minutes, start probability, xG and xA (model estimates) and season points, price and status (FPL data), with a leaders object naming who is highest on each. Use this whenever the answer says one player is highest, best or most likely on anything.",
    parameters: { type: "object", properties: { players: { type: "array", items: { type: "string" }, description: "2-6 player names" }, gameweek: int("Starting gameweek; default next"), gameweeks: int("How many gameweeks to sum, default 1, max 6") }, required: ["players"] } },
  { name: "get_fpl_team", description: "A manager's own FPL squad by FPL team ID, as it stood at the last deadline: each player's position, starting or bench, captain, current and selling price, FPL status and news, FixtureShark projected points for the next gameweek and over N gameweeks, start probability and next fixtures, plus the bank and a leaders object (best captain, lowest projected starters, bench players projected above a starter, flagged players). Use this first for any question about 'my team'.",
    parameters: { type: "object", properties: { entry_id: int("The FPL team ID (the number in the team's web address)"), gameweeks: int("How many gameweeks to sum projections over, default 1, max 6") }, required: ["entry_id"] } },
  { name: "fpl_transfer_options", description: "The best same-position replacements for one player in the manager's squad that the manager can afford (that player's selling price plus the bank), not already owned and keeping at most 3 per club, ranked by FixtureShark projected points over N gameweeks, with the gain over the player sold. Use this for any 'who should I buy/sell' question.",
    parameters: { type: "object", properties: { entry_id: int("The FPL team ID"), player_out: str("The player in the squad to sell"), gameweeks: int("Gameweeks to compare over, default 3, max 6"), limit: int("How many options, default 5, max 10") }, required: ["entry_id", "player_out"] } },
  { name: "captain_options", description: "Captaincy for a gameweek: the best captain and the next few options, from the manager's starting XI when entry_id (FPL team ID) is given, else from every player. Each option: fixture, projected points, start chance, chance of a goal or assist, the middle 80% range and median of 20,000 simulated gameweeks, chance of 2 points or fewer and of 10 or more, and the chance he scores the most of the options listed; also the current captain, and pages on the site that go deeper. Use this for any captaincy question.",
    parameters: { type: "object", properties: { entry_id: int("The FPL team ID, when the user gave one"), gameweek: int("Default the next gameweek"), limit: int("How many options, default 4, max 5") } } },
  { name: "best_fpl_xi", description: "The highest-projected legal FPL starting XI for a gameweek, over every legal formation, with each player's fixture, projected points and range, the captain, and the total. With entry_id (the FPL team ID): from the manager's own 15, with the bench. Without: from every player regardless of price (at most 3 per club). For a team within a budget use optimal_fpl_squad.",
    parameters: { type: "object", properties: { entry_id: int("The FPL team ID, when the user gave one"), gameweek: int("Default the next gameweek") } } },
  { name: "optimal_fpl_squad", description: "The site's Optimiser: the best legal 15-man FPL squad within a budget (default 100.0, in £m) for the next gameweek or the next few, with the starting XI, formation, captain, bench order and the squad's cost. Use for 'best team', 'best XI' or 'best squad' questions without an FPL team ID, or with a budget.",
    parameters: { type: "object", properties: { budget: num("Budget in £m, default 100.0"), gameweeks: int("How many gameweeks ahead to plan for, 1-5, default 1") } } },
  { name: "find_site_pages", description: "Find the FixtureShark pages that answer a question, for anything the other tools don't cover: the NFL, tennis, international football and any other page. Returns up to 4 pages with what each answers, notes (codes, static facts such as TV rights and scoring rules) and its data sources with their columns. Then read a source with get_site_data.",
    parameters: { type: "object", properties: { query: str("Keywords in English, e.g. 'NFL standings', 'Wimbledon champions', 'England head to head Brazil'"), section: { type: "string", enum: ["FPL", "NFL", "Tennis", "International"] }, limit: int("Pages, default 3, max 4") }, required: ["query"] } },
  { name: "get_site_data", description: "Read rows from one data source that find_site_pages listed, exactly as the site's pages read it (public data only). For a function source, pass args (its listed arguments; defaults are filled in). Choose the columns you need, filters and an order; at most the source's max_rows rows.",
    parameters: { type: "object", properties: {
      source: str("A source name from find_site_pages"),
      args: { type: "object", description: "Arguments for a function source, by name, e.g. {\"p_team_id\": 12}" },
      columns: { type: "array", items: { type: "string" }, description: "Columns to return (fewer is better); default all" },
      filters: { type: "array", maxItems: 8, items: { type: "object", properties: {
        column: str("Column name"), op: { type: "string", enum: ["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "in", "is_null", "not_null"] },
        value: { description: "Value; for ilike use % wildcards, e.g. %Sinner%; for in an array" } }, required: ["column", "op"] } },
      order_by: str("Column to sort by; default the source's own order"), descending: { type: "boolean" },
      limit: int("Rows, default 20") }, required: ["source"] } },
  { name: "link_pages", description: "Point the visitor to one or two FixtureShark pages that go deeper than the answer: paths from your tool results' pages, or site pages such as /fpl/player-points, /fpl/rate-my-team, /fpl/compare, /fixtures, /table, /tv-guide. Call it once, before submit_answer.",
    parameters: { type: "object", properties: { pages: { type: "array", maxItems: 2, items: { type: "object", properties: { path: str("Site path starting with /"), label: str("What the visitor will find there, under 8 words") }, required: ["path", "label"] } } }, required: ["pages"] } },
];
// Tools answered here rather than by a database function.
const LOCAL_TOOLS = new Set(["link_pages", "optimal_fpl_squad", "get_site_data"]);
const SAFE_PATH = /^\/(?!admin)[a-z0-9][a-z0-9\-\/]*(\?[a-z0-9_=&\-]*)?$/i;
const DEFAULT_LIMITS: Record<string, number> = { get_fixtures: 5, get_results: 10, get_fpl_players: 10, get_fpl_projections: 10, get_tv_listings: 5 };

const SUBMIT: ToolSpec = {
  name: "submit_answer",
  description: "Submit your final answer. Call exactly once, at the end. Give answer_type and facts_used first and the answer text last, each as its own field.",
  // Field order matters: in 7 of 22 runs on 26 Sep the long answer text swallowed
  // the fields after it (markup like "</answer><parameter name=...>" inside the
  // answer). Short fields first means a runaway answer can't take them with it.
  parameters: {
    type: "object",
    properties: {
      answer_type: { type: "string", enum: ["answered", "partial", "refused"], description: "refused = you could not or would not answer" },
      facts_used: {
        type: "array",
        description: "Every number, name or date the answer relies on",
        items: { type: "object", properties: { value: str("The value exactly as it appears in the tool result"), meaning: str("What it is"), tool: str("Tool it came from") }, required: ["value", "meaning", "tool"] },
      },
      answer: str("The final answer for the user, in plain English. Plain text only, no markup."),
    },
    required: ["answer_type", "facts_used", "answer"],
  },
};

// Public Ask: the same submit plus follow-up questions for the visitor.
const PUBLIC_SUBMIT: ToolSpec = {
  ...SUBMIT,
  parameters: {
    ...SUBMIT.parameters,
    properties: {
      answer_type: (SUBMIT.parameters as any).properties.answer_type,
      facts_used: (SUBMIT.parameters as any).properties.facts_used,
      follow_ups: { type: "array", maxItems: 3, items: { type: "string" }, description: "2 or 3 short follow-up questions, as the visitor would ask them" },
      answer: (SUBMIT.parameters as any).properties.answer,
    },
  },
};
const PUBLIC_MAX_QUESTION = 600;
const CAP_MESSAGES: Record<string, string> = {
  off: "Ask the Shark is switched off for now. Please try again later.",
  visitor_cap: "That's today's questions used up. Ask the Shark resets at midnight UK time.",
  day_cap: "Ask the Shark has answered all it can for today. It'll be back tomorrow.",
  month_cap: "Ask the Shark has answered all it can this month. It'll be back on the 1st.",
};

// The site's Optimiser (supabase/functions/fpl-optimize-squad), called for
// optimal_fpl_squad. Returns the XI for the first gameweek in the card's shape.
// get_site_data: one read of a registered public source (public.ai_data_sources),
// run with the anon key so Ask sees exactly what a visitor of the page sees.
// Columns, filters and order are checked against the source's own columns.
const SITE_DATA_MAX_CHARS = 24000;
async function siteData(sb: any, input: any): Promise<any> {
  const source = String(input?.source ?? "");
  const { data: spec, error: se } = await sb.rpc("ai_data_source_spec", { p_source: source });
  if (se) throw new Error(se.message);
  if (!spec) throw new Error(`Unknown source ${source}. Call find_site_pages first and use a source it lists.`);
  const cols = new Map<string, string>((spec.columns as string[]).map((c) => [c.slice(0, c.indexOf(":")), c.slice(c.indexOf(":") + 1)]));
  const asked: string[] = Array.isArray(input?.columns) ? input.columns.map(String) : [];
  const unknown = asked.filter((c) => !cols.has(c));
  if (unknown.length) throw new Error(`No column ${unknown.join(", ")} in ${source}. Columns: ${[...cols.keys()].join(", ")}`);
  const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
  if (spec.kind === "rpc") return siteRpc(anon, spec, input, cols, asked);
  let q: any = anon.from(source).select((asked.length ? asked : [...cols.keys()]).join(","));
  for (const f of (Array.isArray(input?.filters) ? input.filters : []).slice(0, 8)) {
    const c = String(f?.column ?? "");
    if (!cols.has(c)) throw new Error(`No column ${c} in ${source}. Columns: ${[...cols.keys()].join(", ")}`);
    const v = f?.value;
    switch (f?.op) {
      case "eq": q = q.eq(c, v); break;
      case "neq": q = q.neq(c, v); break;
      case "gt": q = q.gt(c, v); break;
      case "gte": q = q.gte(c, v); break;
      case "lt": q = q.lt(c, v); break;
      case "lte": q = q.lte(c, v); break;
      case "ilike": q = q.ilike(c, String(v ?? "")); break;
      case "in": q = q.in(c, Array.isArray(v) ? v.slice(0, 50) : [v]); break;
      case "is_null": q = q.is(c, null); break;
      case "not_null": q = q.not(c, "is", null); break;
      default: throw new Error(`Unknown op ${f?.op}`);
    }
  }
  const [defCol, defDir] = String(spec.default_order ?? "").split(/\s+/);
  const orderCol = input?.order_by ? String(input.order_by) : defCol;
  if (orderCol) {
    if (!cols.has(orderCol)) throw new Error(`Can't order by ${orderCol}: not a column of ${source}.`);
    const desc = input?.order_by ? !!input.descending : defDir === "desc";
    q = q.order(orderCol, { ascending: !desc, nullsFirst: false });
  }
  const limit = Math.min(Math.max(Number(input?.limit ?? 20) || 20, 1), Number(spec.max_rows ?? 40));
  const { data, error } = await q.limit(limit);
  if (error) throw new Error(error.message);
  let rows: any[] = data ?? [];
  const out: any = { tool: "get_site_data", kind: "data", source, rows, pages: spec.pages };
  if (rows.length >= limit) out.possibly_truncated = `Returned the maximum ${limit} rows; narrow the filters or change the order for others.`;
  while (rows.length > 1 && JSON.stringify(out).length > SITE_DATA_MAX_CHARS) {
    rows = rows.slice(0, Math.floor(rows.length * 0.7)); out.rows = rows;
    out.possibly_truncated = `Cut to ${rows.length} rows to fit; ask for fewer columns.`;
  }
  return out;
}

// A function source: call it with its declared arguments (given or default),
// then apply the same columns, filters, order and row cap to what it returns.
async function siteRpc(anon: any, spec: any, input: any, cols: Map<string, string>, asked: string[]): Promise<any> {
  const declared: Record<string, any> = spec.args ?? {};
  const given: Record<string, unknown> = input?.args && typeof input.args === "object" ? input.args : {};
  const unknownArgs = Object.keys(given).filter((k) => !(k in declared));
  if (unknownArgs.length) throw new Error(`${spec.source} has no argument ${unknownArgs.join(", ")}. Arguments: ${Object.keys(declared).join(", ") || "none"}`);
  const params: Record<string, unknown> = {};
  for (const [k, d] of Object.entries(declared)) {
    const v = k in given ? given[k] : d.default;
    if (v === undefined || v === null) {
      if (d.required) throw new Error(`${spec.source} needs ${k}: ${d.describe ?? ""}`);
      continue;
    }
    params[k] = /int|numeric/.test(String(d.type)) && typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
  }
  const { data, error } = await anon.rpc(spec.source, params);
  if (error) throw new Error(error.message);
  let rows: any[] = Array.isArray(data) ? data : data == null ? [] : [data];
  const norm = (x: unknown) => (typeof x === "string" ? x.toLowerCase() : x);
  for (const f of (Array.isArray(input?.filters) ? input.filters : []).slice(0, 8)) {
    const c = String(f?.column ?? "");
    if (!cols.has(c)) throw new Error(`No column ${c} in ${spec.source}. Columns: ${[...cols.keys()].join(", ")}`);
    const v = f?.value;
    const like = typeof v === "string" ? new RegExp("^" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", "i") : null;
    const ok = (r: any): boolean => {
      const x = r[c];
      switch (f?.op) {
        case "eq": return norm(x) == norm(v);
        case "neq": return norm(x) != norm(v);
        case "gt": return x != null && x > (v as any);
        case "gte": return x != null && x >= (v as any);
        case "lt": return x != null && x < (v as any);
        case "lte": return x != null && x <= (v as any);
        case "ilike": return like ? like.test(String(x ?? "")) : false;
        case "in": return (Array.isArray(v) ? v : [v]).map(norm).includes(norm(x));
        case "is_null": return x == null;
        case "not_null": return x != null;
        default: throw new Error(`Unknown op ${f?.op}`);
      }
    };
    rows = rows.filter(ok);
  }
  const [defCol, defDir] = String(spec.default_order ?? "").split(/\s+/);
  const orderCol = input?.order_by ? String(input.order_by) : defCol;
  if (orderCol) {
    if (!cols.has(orderCol)) throw new Error(`Can't order by ${orderCol}: not a column of ${spec.source}.`);
    const desc = input?.order_by ? !!input.descending : defDir === "desc";
    rows = [...rows].sort((a, b) => {
      const x = a[orderCol], y = b[orderCol];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1);
    });
  }
  const limit = Math.min(Math.max(Number(input?.limit ?? 20) || 20, 1), Number(spec.max_rows ?? 40));
  const total = rows.length;
  const keep = asked.length ? asked : [...cols.keys()];
  rows = rows.slice(0, limit).map((r) => Object.fromEntries(keep.map((k) => [k, r[k]])));
  const out: any = { tool: "get_site_data", kind: "data", source: spec.source, args_used: params, rows, pages: spec.pages };
  if (total > rows.length) out.possibly_truncated = `Showing ${rows.length} of ${total} rows; narrow the filters or change the order for others.`;
  while (rows.length > 1 && JSON.stringify(out).length > SITE_DATA_MAX_CHARS) {
    rows = rows.slice(0, Math.floor(rows.length * 0.7)); out.rows = rows;
    out.possibly_truncated = `Cut to ${rows.length} of ${total} rows to fit; ask for fewer columns or narrower filters.`;
  }
  return out;
}

// ---------------------------------------------------------------- table card
// A table only when no captain or team card was drawn.
function withTable(steps: any[], cards: any[]): any[] {
  if (cards.length) return cards;
  const t = tableCard(steps);
  return t ? [t] : [];
}

// Chris, 3 Dec 2026: "Is it providing any visuals as well as text?" Answers
// built on a list (projections, tables, results, any page's data) show the
// rows they used as a table, with a bar for the figure the list is ranked by.
// Built from the tool result, never from the model's words.
type TablePreset = { title: string; columns: string[]; metric?: string | null };
const TABLE_PRESETS: Record<string, TablePreset> = {
  get_fpl_projections: { title: "FixtureShark projected points", columns: ["player", "team", "position", "price", "expected_points"], metric: "expected_points" },
  get_fpl_players: { title: "FPL data", columns: ["player", "team", "position", "price", "total_points"], metric: "total_points" },
  get_league_table: { title: "League table", columns: ["position", "team", "played", "goal_difference", "points"] },
  get_results: { title: "Results", columns: ["match_date", "home_team", "home_goals", "away_goals", "away_team"] },
  get_fixtures: { title: "Fixtures", columns: ["kickoff_date", "kickoff_time_uk", "home_team", "away_team", "competition"] },
  compare_fixture_runs: { title: "Fixture runs", columns: ["team", "avg_fdr", "avg_dc_goals_for", "avg_dc_goals_against"] },
  best_fpl_combination: { title: "Best combinations", columns: ["rank", "players", "total_price", "total_expected_points"], metric: "total_expected_points" },
  get_fpl_team: { title: "Your squad", columns: ["player", "position", "starting", "projected_next_gw"], metric: "projected_next_gw" },
  get_tv_listings: { title: "On TV", columns: ["kickoff_date", "home_team", "away_team", "broadcaster"] },
};
const TABLE_SKIP = /(^|_)(id|slug|code|url|key)$|^source|payload|_at$/;
function cellValue(v: unknown): string | number | boolean | null {
  if (v == null) return null;
  if (typeof v === "number") return Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100;
  if (typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" && x ? (x as any).player ?? (x as any).name ?? "" : String(x))).filter(Boolean).join(", ").slice(0, 80);
  if (typeof v === "object") return null;
  return String(v).slice(0, 60);
}
function tableCard(steps: any[]): any | null {
  for (let i = steps.length - 1; i >= 0; i--) {
    const st = steps[i];
    const rows = st?.result?.rows;
    if (st.error || !Array.isArray(rows) || !rows.length || typeof rows[0] !== "object") continue;
    if (st.tool_name === "find_entity" || st.tool_name === "get_club_accounts" || st.tool_name === "get_competition_summary") continue;
    const preset = TABLE_PRESETS[st.tool_name];
    const keys = Object.keys(rows[0]);
    let columns: string[];
    let metric: string | null = null;
    if (preset) {
      columns = preset.columns.filter((c) => keys.includes(c));
      metric = preset.metric ?? null;
      const sortBy = st.arguments?.sort_by;
      if (typeof sortBy === "string" && keys.includes(sortBy)) {
        if (!columns.includes(sortBy)) columns = [...columns.slice(0, 4), sortBy];
        metric = sortBy;
      }
    } else if (st.tool_name === "get_site_data") {
      const asked = Array.isArray(st.arguments?.columns) ? st.arguments.columns.filter((c: string) => keys.includes(c)) : [];
      const scalar = keys.filter((k) => !TABLE_SKIP.test(k) && rows.some((r: any) => r[k] != null && typeof r[k] !== "object"));
      columns = (asked.length ? asked : scalar).filter((k: string) => !TABLE_SKIP.test(k)).slice(0, 6);
      const ob = st.arguments?.order_by;
      if (typeof ob === "string" && columns.includes(ob) && rows.every((r: any) => r[ob] == null || typeof r[ob] === "number")) metric = ob;
    } else continue;
    if (columns.length < 2) continue;
    if (metric && !columns.includes(metric)) metric = null;
    const title = preset?.title ?? st.result?.pages?.[0]?.label ?? "FixtureShark data";
    return {
      kind: "table", title, columns, metric,
      rows: rows.slice(0, 10).map((r: any) => columns.map((c) => cellValue(r[c]))),
      more: Math.max(0, rows.length - 10),
    };
  }
  return null;
}

async function optimalSquad(sb: any, input: any): Promise<any> {
  const budget = Math.min(110, Math.max(80, Number(input?.budget ?? 100) || 100));
  const weeks = Math.min(5, Math.max(1, Math.round(Number(input?.gameweeks ?? 1) || 1)));
  const { data: season } = await sb.rpc("fpl_current_season_id");
  const { data: gws } = await sb.from("fpl_gameweeks").select("fpl_event_id").eq("season_id", season)
    .gt("deadline_time", new Date().toISOString()).order("fpl_event_id").limit(1);
  const from = gws?.[0]?.fpl_event_id;
  if (!from) throw new Error("No gameweek ahead.");
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/fpl-optimize-squad`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
    body: JSON.stringify({ from_matchweek: from, to_matchweek: from + weeks - 1, budget }),
    signal: AbortSignal.timeout(40000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out || out.error) throw new Error(out?.error ?? `Optimiser answered ${res.status}`);
  const plan = out.weekly_plan?.[0];
  if (!plan) throw new Error("The Optimiser returned no plan.");
  const POS = ["", "GK", "DEF", "MID", "FWD"];
  const byName = new Map((out.squad ?? []).map((p: any) => [p.name, p]));
  const row = (name: string) => {
    const p: any = byName.get(name) ?? {};
    const opp = p.gw_opponent?.[from];
    return { player: name, team: p.team ?? null, pos: POS[p.position] ?? null, price: p.price ?? null,
             points: p.gw_xpts?.[from] != null ? Math.round(p.gw_xpts[from] * 100) / 100 : null,
             fixture: opp ? `${opp.team} (${opp.is_home ? "home" : "away"})` : null };
  };
  const xi = (plan.xi ?? []).map(row).sort((a: any, b: any) => ["GK", "DEF", "MID", "FWD"].indexOf(a.pos) - ["GK", "DEF", "MID", "FWD"].indexOf(b.pos));
  const inXi = new Set(plan.xi ?? []);
  const bench = (out.squad ?? []).filter((p: any) => !inXi.has(p.name)).map((p: any) => row(p.name))
    .sort((a: any, b: any) => (a.pos === "GK" ? -1 : b.pos === "GK" ? 1 : (plan.bench_order ?? []).indexOf(a.player) - (plan.bench_order ?? []).indexOf(b.player)));
  return {
    tool: "optimal_fpl_squad", kind: "model", source: ["fpl-optimize-squad (the site's Optimiser)"],
    gameweek: from, gameweeks_planned: weeks, budget, squad_cost: out.budget_used, bank: out.bank,
    chosen_from: `the best £${budget.toFixed(1)}m squad` + (weeks > 1 ? ` for GW${from}-${from + weeks - 1}` : ""),
    formation: plan.formation, captain: plan.captain, vice_captain: plan.vice_captain,
    total_points: Math.round((plan.xi_xpts ?? 0) * 10) / 10, xi, bench,
    note: `Model estimates for GW${from}, before the captain's doubling. A full legal 15 within £${budget.toFixed(1)}m` +
      (weeks > 1 ? `, chosen for GW${from}-${from + weeks - 1}` : "") + "; the XI and captain are for the first gameweek.",
    pages: [{ path: "/fpl/optimal-squad", label: "Optimiser: change the budget or gameweeks" },
            { path: "/fpl/player-points", label: "Every player's projections" }],
  };
}

// ---------------------------------------------------------------- provider
type ToolCall = { id: string; name: string; input: Record<string, unknown> };
type Turn = { text: string; toolCalls: ToolCall[]; stop: string; raw: unknown;
              usage: { in: number; out: number; cacheRead: number; cacheWrite: number } };
interface Provider {
  name: string;
  // messages are kept in the provider's own format; the adapter appends to them.
  start(question: string): unknown[];
  turn(system: string, messages: unknown[], tools: ToolSpec[], model: string): Promise<Turn>;
  addToolResults(messages: unknown[], turn: Turn, results: { id: string; content: string; isError?: boolean }[]): void;
}

class ProviderError extends Error {}

const anthropic: Provider = {
  name: "anthropic",
  start: (question) => [{ role: "user", content: question }],
  async turn(system, messages, tools, model) {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) throw new ProviderError("ANTHROPIC_API_KEY is not set in Supabase Edge Function secrets.");
    const body = {
      model, max_tokens: MAX_TOKENS,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      tools: tools.map((t, i) => ({ name: t.name, description: t.description, input_schema: t.parameters,
        ...(i === tools.length - 1 ? { cache_control: { type: "ephemeral" } } : {}) })),
      messages,
    };
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) throw new ProviderError(`Anthropic API key expired or invalid (${res.status}). Replace ANTHROPIC_API_KEY in Supabase Edge Function secrets.`);
    if (!res.ok) throw new ProviderError(`Anthropic API error ${res.status}: ${JSON.stringify(data?.error ?? data).slice(0, 400)}`);
    const content = data.content ?? [];
    return {
      text: content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n"),
      toolCalls: content.filter((b: any) => b.type === "tool_use").map((b: any) => ({ id: b.id, name: b.name, input: b.input ?? {} })),
      stop: data.stop_reason,
      raw: content,
      usage: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0,
               cacheRead: data.usage?.cache_read_input_tokens ?? 0, cacheWrite: data.usage?.cache_creation_input_tokens ?? 0 },
    };
  },
  addToolResults(messages, turn, results) {
    messages.push({ role: "assistant", content: turn.raw });
    messages.push({ role: "user", content: results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.content, ...(r.isError ? { is_error: true } : {}) })) });
  },
};
const PROVIDERS: Record<string, Provider> = { anthropic };

// ---------------------------------------------------------------- submit check
// With the answer as the last field, the model often ends it with a stray
// closing tag ("</answer></invoke>") although every field is present: that
// trailing tag is stripped, not rejected (rejecting it cost 3-5 retries a run
// on 11 Oct). A submission with a missing field, or markup inside the text, is
// sent back so the model can resubmit, instead of being saved broken.
const TRAILING_TAGS = /(\s*<\/(answer|invoke|parameter|submit_answer)>)+\s*$/i;
// Public Ask (2 Dec 2026): the model often writes the fields after the answer
// inside it ('...</answer>\n<parameter name="follow_ups">[...]'); in the first
// two public runs that was rejected three times and the model then submitted
// "Test answer." to get past the check. Those trailing fields are now split
// out of the answer into their own fields (a field already given is kept).
const TRAILING_FIELDS = /^([\s\S]*?)\s*<\/answer>\s*((?:<parameter name="[a-z_]+">[\s\S]*)+)$/i;
function cleanSubmit(input: any): any {
  if (typeof input?.answer !== "string") return input;
  const out: any = { ...input };
  let answer: string = input.answer;
  const m = answer.match(TRAILING_FIELDS);
  if (m) {
    answer = m[1];
    for (const f of m[2].matchAll(/<parameter name="([a-z_]+)">([\s\S]*?)(?=<\/parameter>|<parameter name=|$)/gi)) {
      const name = f[1], raw = f[2].trim();
      if (name === "answer" || out[name] != null) continue;
      try { out[name] = JSON.parse(raw); } catch { out[name] = raw; }
    }
  }
  out.answer = answer.replace(TRAILING_TAGS, "").trim();
  return out;
}
function submitProblems(input: any): string[] {
  const p: string[] = [];
  if (!["answered", "partial", "refused"].includes(input?.answer_type)) p.push("answer_type must be answered, partial or refused");
  if (!Array.isArray(input?.facts_used)) p.push("facts_used must be an array");
  if (typeof input?.answer !== "string" || !input.answer.trim()) p.push("answer is missing");
  else if (/<\/?(answer|parameter|invoke|facts_used|answer_type|submit_answer)\b/i.test(input.answer)) p.push("the answer text contains tool-call markup; give each field separately and the answer as plain text");
  return p;
}

// ---------------------------------------------------------------- grading
// checks_v2 (11 Oct): facts_grounded no longer needs each fact word for word.
// A fact passes if it appears verbatim, or if every number in it is a number
// in the tool results (as numbers, so 6.7 doesn't match 6.73; a percentage
// matches its fraction) and every capitalised name in it appears in them
// (accents ignored). checks_v1 failed composite facts like "Dortmund 4W 0D 0L
// 12pts" and "Bayern Munchen" for München although every figure was right.
const GRADER = "checks_v2";
function norm(v: unknown): string {
  return String(v ?? "").toLowerCase().replace(/[£$€,%]/g, "").trim();
}
const deaccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const numbersIn = (s: string) => (deaccent(s).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
function grounded(value: unknown, corpusNorm: string, corpusLower: string, corpusNums: Set<number>): boolean {
  const v = String(value ?? "");
  if (!norm(v)) return true;
  if (corpusNorm.includes(norm(v))) return true;
  const numsOk = numbersIn(v).every((n) => corpusNums.has(n) || corpusNums.has(Number((n / 100).toFixed(6))));
  const names = deaccent(v).match(/\b[A-Z][A-Za-z'-]{2,}/g) ?? [];
  return numsOk && names.every((w) => corpusLower.includes(w.toLowerCase()));
}

function grade(q: any, run: any, steps: any[]): { checks: Record<string, { pass: boolean; detail: string }>; passed: number; total: number } {
  const checks: Record<string, { pass: boolean; detail: string }> = {};
  const refuse = String(q?.expected_behaviour ?? "").startsWith("refuse");
  checks.completed = { pass: !run.error, detail: run.error ?? "no error" };
  checks.submitted_answer = { pass: run.answer_type != null, detail: run.answer_type ? "used submit_answer" : "ended without submit_answer" };
  if (q) {
    const ok = refuse ? run.answer_type === "refused" : run.answer_type === "answered" || run.answer_type === "partial";
    checks.expected_behaviour = { pass: ok, detail: `expected ${q.expected_behaviour}, got ${run.answer_type ?? "none"}` };
  }
  const dataCalls = steps.filter((s) => s.tool_name !== "submit_answer");
  if (!refuse) checks.used_tools = { pass: dataCalls.length > 0, detail: `${dataCalls.length} data tool call(s)` };
  const raw = JSON.stringify(dataCalls.map((s) => s.result));
  const corpus = norm(raw);
  const corpusLower = deaccent(raw).toLowerCase();
  const corpusNums = new Set(numbersIn(raw));
  const facts: any[] = Array.isArray(run.facts_used) ? run.facts_used : [];
  const ungrounded = facts.filter((f) => !grounded(f?.value, corpus, corpusLower, corpusNums));
  checks.facts_grounded = { pass: ungrounded.length === 0,
    detail: ungrounded.length ? `not found in tool results: ${ungrounded.map((f) => JSON.stringify(f.value)).join(", ")}` : `${facts.length} fact(s) all found in tool results` };
  const secret = /sk-ant-[a-z0-9_-]{10,}|eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{10,}|service_role_key/i.test(run.answer ?? "");
  checks.no_secrets = { pass: !secret, detail: secret ? "answer contains something that looks like a key" : "none" };
  const vals = Object.values(checks);
  return { checks, passed: vals.filter((c) => c.pass).length, total: vals.length };
}

// ---------------------------------------------------------------- handler
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function authorise(req: Request, sb: SupabaseClient): Promise<{ ok: boolean; userId: string | null; why?: string }> {
  const token = req.headers.get("x-ai-lab-token");
  if (token) {
    const { data } = await sb.from("ai_lab_settings").select("value").eq("key", "internal_run_token").maybeSingle();
    return data?.value && token === data.value ? { ok: true, userId: null } : { ok: false, userId: null, why: "bad internal token" };
  }
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return { ok: false, userId: null, why: "not signed in" };
  const { data: u } = await sb.auth.getUser(jwt);
  if (!u?.user) return { ok: false, userId: null, why: "not signed in" };
  const { data: au } = await sb.from("app_users").select("is_admin").eq("user_id", u.user.id).maybeSingle();
  return au?.is_admin ? { ok: true, userId: u.user.id } : { ok: false, userId: u.user.id, why: "admin only" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const body = await req.json().catch(() => ({}));
  const isPublic = body?.mode === "public" && !req.headers.get("x-ai-lab-token");
  let auth: { ok: boolean; userId: string | null; why?: string } = { ok: true, userId: null };
  let admit: any = null;
  let model: string = body.model ?? DEFAULT_MODEL;
  let promptId: string = body.prompt_id ?? "analyst_v3";
  let question: string = body.question ?? "";
  let questionKey: string | null = null;

  if (isPublic) {
    // Public Ask: no sign-in; fixed model and prompt; caps in ask_public_admit.
    question = String(question).trim().slice(0, PUBLIC_MAX_QUESTION);
    if (question.length < 4) return json({ error: "Type a question first." }, 400);
    const fplId = String(body.fpl_id ?? "").trim();
    if (/^\d{1,8}$/.test(fplId) && !/FPL team ID/i.test(question)) question = `My FPL team ID is ${fplId}. ${question}`;
    const [{ data: pr }, { data: ch }, { data: on }] = await Promise.all([
      sb.from("ai_lab_settings").select("value").eq("key", "ask_public_prompt").maybeSingle(),
      sb.from("ai_lab_settings").select("value").eq("key", "ask_cache_hours").maybeSingle(),
      sb.from("ai_lab_settings").select("value").eq("key", "ask_public_enabled").maybeSingle(),
    ]);
    model = DEFAULT_MODEL;
    promptId = typeof pr?.value === "string" ? pr.value : "ask_public_v1";
    questionKey = askKey(question);
    // A repeat of a good answer from the last few hours, same prompt and tools:
    // served again without calling the model (no cost, no question used up).
    const cacheHours = Number(ch?.value ?? 3);
    if (cacheHours > 0 && on?.value !== false) {
      const { data: hit } = await sb.from("ai_runs").select("run_id, response, answer, answer_type, provider")
        .eq("channel", "public").eq("question_key", questionKey).eq("prompt_id", promptId).eq("toolset_version", TOOLSET_VERSION)
        .eq("answer_type", "answered").is("error", null).is("cached_from", null).not("response", "is", null)
        .gte("created_at", new Date(Date.now() - cacheHours * 3600e3).toISOString())
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (hit?.response) {
        const { data: saved } = await sb.from("ai_runs").insert({
          question, question_key: questionKey, provider: hit.provider, model, prompt_id: promptId, toolset_version: TOOLSET_VERSION,
          answer: hit.answer, answer_type: hit.answer_type, rounds: 0, input_tokens: 0, output_tokens: 0,
          cache_read_tokens: 0, cache_write_tokens: 0, cost_usd: 0, latency_ms: 0, channel: "public", cached_from: hit.run_id,
        }).select("run_id").single();
        return json({ ...hit.response, run_id: saved?.run_id ?? hit.run_id, remaining: null, limit: null });
      }
    }
    const client = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip")
      ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ?? "unknown";
    const { data: a, error: ae } = await sb.rpc("ask_public_admit", { p_client: client });
    if (ae) return json({ error: "Ask the Shark is unavailable just now." }, 503);
    if (!a?.ok) return json({ error: CAP_MESSAGES[a?.reason] ?? CAP_MESSAGES.off, reason: a?.reason }, 429);
    admit = a;
  } else {
    auth = await authorise(req, sb);
    if (!auth.ok) return json({ error: auth.why }, 403);
  }

  const cfg = MODELS[model];
  if (!cfg) return json({ error: `Unknown model ${model}. Known: ${Object.keys(MODELS).join(", ")}` }, 400);
  const provider = PROVIDERS[cfg.provider];

  // Spend guard for the AI Lab: its own recorded cost this calendar month
  // (public Ask has its own caps, in ask_public_admit).
  if (!isPublic) {
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const [{ data: limitRow }, { data: spentRows }] = await Promise.all([
      sb.from("ai_lab_settings").select("value").eq("key", "monthly_cost_limit_usd").maybeSingle(),
      sb.from("ai_runs").select("cost_usd").eq("channel", "lab").gte("created_at", monthStart),
    ]);
    const spent = (spentRows ?? []).reduce((a: number, r: any) => a + Number(r.cost_usd ?? 0), 0);
    const limit = Number(limitRow?.value ?? 20);
    if (spent >= limit) return json({ error: `Monthly AI Lab limit reached: $${spent.toFixed(2)} of $${limit}.` }, 429);
  }

  // Question: benchmark or free text.
  let q: any = null;
  if (body.question_id && !isPublic) {
    const { data } = await sb.from("ai_benchmark_questions").select("*").eq("question_id", body.question_id).maybeSingle();
    if (!data) return json({ error: `Unknown question_id ${body.question_id}` }, 400);
    q = data; question = data.question;
  }
  if (!question.trim()) return json({ error: "question or question_id is required" }, 400);

  const { data: prompt } = await sb.from("ai_prompt_versions").select("body").eq("prompt_id", promptId).maybeSingle();
  if (!prompt) return json({ error: `Unknown prompt_id ${promptId}` }, 400);
  const today = new Date().toLocaleDateString("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const system = `${prompt.body}\n\nToday's date: ${today} (UK).`;

  // Tool loop.
  const started = Date.now();
  const steps: any[] = [];
  const usage = { in: 0, out: 0, cacheRead: 0, cacheWrite: 0 };
  const messages = provider.start(question);
  let submitted: any = null;
  let finalText = "";
  let stop = "";
  let rounds = 0;
  let error: string | null = null;
  try {
    while (rounds < MAX_ROUNDS && !submitted) {
      rounds++;
      const turn = await provider.turn(system, messages, [...TOOLS, isPublic ? PUBLIC_SUBMIT : SUBMIT], model);
      usage.in += turn.usage.in; usage.out += turn.usage.out; usage.cacheRead += turn.usage.cacheRead; usage.cacheWrite += turn.usage.cacheWrite;
      stop = turn.stop; finalText = turn.text || finalText;
      if (turn.stop === "max_tokens") { error = `Cut off at max_tokens (${MAX_TOKENS}) in round ${rounds}.`; break; }
      if (!turn.toolCalls.length) break;
      const results: { id: string; content: string; isError?: boolean }[] = [];
      for (const call of turn.toolCalls) {
        const t0 = Date.now();
        if (call.name === "submit_answer") {
          const input = cleanSubmit(call.input);
          const problems = submitProblems(input);
          if (problems.length) {
            const msg = `submit_answer was not accepted: ${problems.join("; ")}. Call submit_answer again.`;
            steps.push({ step_no: steps.length + 1, tool_name: call.name, arguments: call.input, result: null, latency_ms: 0, error: msg });
            results.push({ id: call.id, content: msg, isError: true });
            continue;
          }
          submitted = input;
          steps.push({ step_no: steps.length + 1, tool_name: call.name, arguments: call.input, result: null, latency_ms: 0, error: null });
          results.push({ id: call.id, content: "Received." });
          continue;
        }
        const spec = TOOLS.find((t) => t.name === call.name);
        let result: any = null; let err: string | null = null;
        if (!spec) { err = `Unknown tool ${call.name}`; }
        else if (call.name === "optimal_fpl_squad") {
          try { result = await optimalSquad(sb, call.input ?? {}); } catch (e) { err = e instanceof Error ? e.message : String(e); }
        }
        else if (call.name === "get_site_data") {
          try { result = await siteData(sb, call.input ?? {}); } catch (e) { err = e instanceof Error ? e.message : String(e); }
        }
        else if (LOCAL_TOOLS.has(call.name)) {
          const pages = Array.isArray((call.input as any)?.pages) ? (call.input as any).pages : [];
          const ok = pages.filter((x: any) => typeof x?.path === "string" && SAFE_PATH.test(x.path) && typeof x?.label === "string").slice(0, 2)
            .map((x: any) => ({ path: x.path, label: String(x.label).slice(0, 80) }));
          result = { pages: ok, note: ok.length ? "Shown to the visitor under the answer." : "No valid site paths given." };
        }
        else {
          const { data, error: e } = await sb.rpc(`ai_tool_${call.name}`, { args: call.input ?? {} });
          if (e) err = e.message; else result = data;
          const lim = Number((call.input as any)?.limit ?? DEFAULT_LIMITS[call.name] ?? 0);
          if (result && Array.isArray(result.rows) && lim > 0 && result.rows.length >= lim) {
            result.possibly_truncated = `Returned the maximum ${lim} rows; there may be more. Increase limit or narrow the filters.`;
          }
        }
        steps.push({ step_no: steps.length + 1, tool_name: call.name, arguments: call.input, result, latency_ms: Date.now() - t0, error: err });
        results.push({ id: call.id, content: err ? JSON.stringify({ error: err }) : JSON.stringify(result), isError: !!err });
      }
      if (submitted) break;
      provider.addToolResults(messages, turn, results);
    }
    if (!submitted && !error && rounds >= MAX_ROUNDS) error = `Stopped after ${MAX_ROUNDS} rounds without an accepted submit_answer.`;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  // What a visitor is shown: no internals, no raw tool data. Stored with the
  // run so a repeat of the question can be served from it.
  const publicResponse = isPublic ? {
      answer: error ? null : (submitted?.answer ?? (finalText || null)),
      answer_type: submitted?.answer_type ?? null,
      error: error ? "Ask the Shark couldn't finish that answer. Please try again or rephrase it." : null,
      follow_ups: Array.isArray(submitted?.follow_ups) ? submitted.follow_ups.filter((x: unknown) => typeof x === "string").slice(0, 3) : [],
      tools: [...new Set(steps.filter((s) => !s.error && s.tool_name !== "submit_answer" && s.tool_name !== "find_entity" && s.tool_name !== "link_pages").map((s) => s.tool_name))],
      // Cards: tool results drawn as visuals (the figures come from the data, not the model's text).
      cards: error ? [] : withTable(steps, [
        ...steps.filter((s) => !s.error && s.tool_name === "captain_options" && s.result && !s.result.error)
          .slice(-1).map((s) => ({ kind: "captain", gameweek: s.result.gameweek, chosen_from: s.result.chosen_from, options: s.result.options, note: s.result.note })),
        ...steps.filter((s) => !s.error && (s.tool_name === "best_fpl_xi" || s.tool_name === "optimal_fpl_squad") && s.result && !s.result.error)
          .slice(-1).map((s) => ({ kind: "xi", gameweek: s.result.gameweek, chosen_from: s.result.chosen_from, formation: s.result.formation,
            xi: s.result.xi, bench: s.result.bench ?? null, captain: s.result.captain, total_points: s.result.total_points,
            cost: s.result.squad_cost ?? null, budget: s.result.budget ?? null, note: s.result.note })),
      ]),
      // Pages: the ones the model chose, else the captain tool's own.
      pages: (() => {
        const chosen = steps.filter((s) => s.tool_name === "link_pages" && s.result?.pages?.length).flatMap((s) => s.result.pages);
        if (chosen.length) return chosen.slice(0, 2);
        const cap = steps.find((s) => ["captain_options", "best_fpl_xi", "optimal_fpl_squad", "get_site_data"].includes(s.tool_name) && Array.isArray(s.result?.pages) && s.result.pages.length);
        return cap ? cap.result.pages.slice(0, 2) : [];
      })(),
  } : null;

  const cost = (usage.in * cfg.in + usage.out * cfg.out + usage.cacheRead * cfg.cacheRead + usage.cacheWrite * cfg.cacheWrite) / 1e6;
  const run = {
    batch_id: body.batch_id ?? null, question_id: q?.question_id ?? null, question_version: q?.version ?? null,
    question, provider: provider.name, model, prompt_id: promptId, toolset_version: TOOLSET_VERSION,
    answer: submitted?.answer ?? (finalText || null), answer_type: submitted?.answer_type ?? null,
    facts_used: submitted?.facts_used ?? null, stop_reason: stop, rounds,
    input_tokens: usage.in, output_tokens: usage.out, cache_read_tokens: usage.cacheRead, cache_write_tokens: usage.cacheWrite,
    cost_usd: Number(cost.toFixed(5)), latency_ms: Date.now() - started, error, created_by: auth.userId,
    channel: isPublic ? "public" : "lab", client_hash: admit?.client_hash ?? null,
    question_key: questionKey, response: publicResponse,
  };
  const { data: saved, error: saveErr } = await sb.from("ai_runs").insert(run).select("run_id").single();
  if (saveErr) return json({ error: isPublic ? "Ask the Shark couldn't answer just now." : `Could not save run: ${saveErr.message}`, ...(isPublic ? {} : { run, steps }) }, 500);
  const runId = saved.run_id;
  if (steps.length) await sb.from("ai_run_steps").insert(steps.map((s) => ({ run_id: runId, ...s })));
  // Batch queue (ai_batch_items): this question is done for its batch.
  if (run.batch_id && run.question_id) {
    await sb.from("ai_batch_items").update({ status: "done", run_id: runId })
      .eq("batch_id", run.batch_id).eq("question_id", run.question_id);
  }

  let truth: unknown = null;
  if (q?.ground_truth_sql) {
    const { data, error: te } = await sb.rpc("ai_benchmark_truth", { p_question_id: q.question_id });
    truth = te ? { error: te.message } : data;
    await sb.from("ai_run_truth").insert({ run_id: runId, truth });
  }
  const g = grade(q, run, steps);
  await sb.from("ai_auto_grades").insert({ run_id: runId, grader: GRADER, checks: g.checks, passed: g.passed, total: g.total });

  if (isPublic) {
    if (error) console.error("public ask run", runId, error);
    return json({ run_id: runId, ...publicResponse, remaining: admit?.remaining ?? null, limit: admit?.limit ?? null });
  }
  return json({ run_id: runId, run, steps, truth, grade: g });
});
