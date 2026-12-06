// ============================================================================
// src/lib/askAdminApi.ts
//
// /admin/ask-log: every public Ask the Shark question, newest first, with the
// answer, and a summary against the caps (Chris, 2 Dec 2026: "Can we also
// monitor the questions being asked on the ask bot?"). The RPC checks
// is_admin() in the database (20261202190000_ask_questions_admin.sql).
// ============================================================================

import { supabase } from './supabase';

const rpc = (supabase as unknown as {
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: Error | null }>;
}).rpc.bind(supabase);

export type AskLogRow = {
  run_id: number; at: string; question: string; fpl_id: string | null; answer: string | null;
  answer_type: 'answered' | 'partial' | 'refused' | null; error: string | null; cost_usd: number | null;
  seconds: number | null; rounds: number | null; prompt: string | null; visitor: string | null; tools: string[] | null; cached?: boolean;
};
export type AskLogSummary = {
  today: number; visitors_today: number; week: number; month_to_date: number; total: number; refused: number; errors: number; from_cache?: number;
  spend_today: number; spend_month: number; cap_day: number; cap_month: number; per_visitor: number; enabled: boolean;
};
export type AskLog = { summary: AskLogSummary; rows: AskLogRow[] };

export async function getAskLog(days = 30): Promise<AskLog> {
  const { data, error } = await rpc('admin_ask_questions', { p_days: days });
  if (error) throw error;
  return data as AskLog;
}

/** The admin home (/admin): Ask use, cache savings, the questions Ask couldn't
 * fully answer, repeats, latest questions, sign-ups and accounts (addresses
 * masked in the database). public.admin_home(), is_admin() only. */
export type AdminHome = {
  ask: {
    today: number; visitors_today: number; week: number; total: number; from_cache: number;
    spend_today: number; spend_month: number; saved_by_cache: number; cap_day: number; cap_month: number; cache_hours: number | null;
  };
  needs_work: { question: string; times: number; last_at: string; how: string; run_id: number }[];
  repeated: { question: string; times: number; from_cache: number }[];
  recent: { run_id: number; at: string; question: string; how: string; cost_usd: number | null }[];
  signups: { confirmed: number; pending: number; rows: { email: string; status: string; at: string; fpl: boolean }[] };
  accounts: { count: number; rows: { email: string; admin: boolean; at: string }[] };
};

export async function getAdminHome(): Promise<AdminHome> {
  const { data, error } = await rpc('admin_home');
  if (error) throw error;
  return data as AdminHome;
}

/** FPL team lookups per day and tool (team = FPL home / Rate My Team / Squad
 * Check, live = FPL Live, ask = Ask the Shark). Counts only: the IDs are never
 * kept. public.admin_fpl_lookups, is_admin() only. */
export type FplLookups = {
  days: { day: string; tool: string; lookups: number; teams: number }[];
  totals: Record<string, { lookups: number; team_days: number }>;
};

export async function getFplLookups(days = 30): Promise<FplLookups> {
  const { data, error } = await rpc('admin_fpl_lookups', { p_days: days });
  if (error) throw error;
  return data as FplLookups;
}
