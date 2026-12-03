// ============================================================================
// src/lib/askApi.ts
//
// Ask the Shark for everyone (/ask, 2 Dec 2026). The question goes to the
// ai-lab-run Edge Function with { mode: 'public' }: the function picks the
// model and prompt, applies the caps (5 questions per visitor a day, $3 a day,
// $40 a month: public.ask_public_admit) and answers only from FixtureShark's
// data. Design: project doc claude/menu-search-ask-design-2026-12-02.md.
// ============================================================================

import { supabase } from './supabase';
import { TOOL_SOURCES } from './aiLabApi';
import type { CaptainCardData } from '../components/CaptainCard';
import type { TeamCardData } from '../components/TeamCard';
import type { TableCardData } from '../components/TableCard';

export type AskResult = {
  run_id: number;
  answer: string | null;
  answer_type: 'answered' | 'partial' | 'refused' | null;
  error: string | null;
  follow_ups: string[];
  tools: string[];
  remaining: number | null;
  limit: number | null;
  /** Tool results drawn as pictures: captain card, team card, and a table for list answers. */
  cards?: (CaptainCardData | TeamCardData | TableCardData)[];
  /** One or two site pages that go deeper. */
  pages?: { path: string; label: string }[];
};

export class AskLimitError extends Error {
  readonly reason: string;
  constructor(message: string, reason: string) {
    super(message);
    this.reason = reason;
  }
}

/** Asks one question. Throws AskLimitError when a cap is reached (the
 * message says when it resets), Error for anything else. */
export async function askShark(question: string, fplId?: string): Promise<AskResult> {
  const body: Record<string, unknown> = { mode: 'public', question: question.trim() };
  if (fplId && /^\d{1,8}$/.test(fplId.trim())) body.fpl_id = fplId.trim();
  const { data, error } = await supabase.functions.invoke('ai-lab-run', { body });
  if (error) {
    // The function's own { error, reason } body is on error.context (the Response).
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    let parsed: { error?: string; reason?: string } | null = null;
    if (context && typeof context.json === 'function') {
      try {
        parsed = (await context.json()) as { error?: string; reason?: string };
      } catch {
        parsed = null;
      }
    }
    if (parsed?.reason) throw new AskLimitError(parsed.error ?? 'Ask the Shark is resting.', parsed.reason);
    throw new Error(parsed?.error ?? "Ask the Shark couldn't be reached. Please try again.");
  }
  return data as AskResult;
}

/** The data an answer used, as readable sources with the page that shows it. */
export function answerSources(tools: string[]): { label: string; kind: 'data' | 'model'; to?: string }[] {
  const seen = new Set<string>();
  const out: { label: string; kind: 'data' | 'model'; to?: string }[] = [];
  for (const t of tools) {
    const s = TOOL_SOURCES[t];
    if (!s || seen.has(s.label)) continue;
    seen.add(s.label);
    out.push(s);
  }
  return out;
}

/** True when what was typed reads like a question rather than a name, so the
 * search box offers Ask the Shark first. */
export function looksLikeQuestion(text: string): boolean {
  const t = text.trim();
  if (t.endsWith('?')) return true;
  const words = t.split(/\s+/).filter(Boolean);
  return words.length >= 4 || /^(who|what|which|when|where|why|how|should|is|are|can|will|does|do|best)\b/i.test(t) && words.length >= 2;
}

/** The address of the Ask page with a question filled in. */
export function askPath(question: string): string {
  return `/ask?q=${encodeURIComponent(question.trim())}`;
}

/** The best few captains across the game for the next gameweek (FPL landing
 * page): the same figures as Ask the Shark's captain card. Null when none. */
export async function getCaptainPicks(): Promise<CaptainCardData | null> {
  const { data, error } = await (supabase as unknown as { rpc: (n: string) => Promise<{ data: unknown; error: unknown }> }).rpc('fpl_captain_picks');
  if (error || !data || typeof data !== 'object') return null;
  const card = data as CaptainCardData;
  return Array.isArray(card.options) && card.options.length ? card : null;
}
