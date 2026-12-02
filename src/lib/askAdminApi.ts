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
  seconds: number | null; rounds: number | null; prompt: string | null; visitor: string | null; tools: string[] | null;
};
export type AskLogSummary = {
  today: number; visitors_today: number; week: number; month_to_date: number; total: number; refused: number; errors: number;
  spend_today: number; spend_month: number; cap_day: number; cap_month: number; per_visitor: number; enabled: boolean;
};
export type AskLog = { summary: AskLogSummary; rows: AskLogRow[] };

export async function getAskLog(days = 30): Promise<AskLog> {
  const { data, error } = await rpc('admin_ask_questions', { p_days: days });
  if (error) throw error;
  return data as AskLog;
}
