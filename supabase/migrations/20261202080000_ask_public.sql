-- ============================================================================
-- Ask the Shark, open to everyone (Chris, 2 Dec 2026: "I think we should
-- create the ask bot here too - it's a good differentiator"; caps chosen:
-- 5 questions per visitor a day, $3 a day, $40 a month in all, separate from
-- the AI Lab's own $20). Design: claude/menu-search-ask-design-2026-12-02.md.
--
-- 1. ai_runs.channel ('lab' or 'public') and client_hash (a visitor's address
--    hashed with that day's random salt; the salt is deleted once the day is
--    over, so the hash can't be traced back afterwards).
-- 2. Settings: ask_public_enabled, ask_per_visitor_day, ask_daily_usd,
--    ask_monthly_usd, ask_public_prompt.
-- 3. public.ask_public_admit(client): service_role only (the ai-lab-run
--    function). Checks the switch, the visitor's count today and the public
--    spend today and this month; on success counts the question.
-- 4. Prompt ask_public_v1: analyst_v3 plus public rules (no betting tips,
--    scope, short answers, follow-up questions).
-- Safe to re-run.
-- ============================================================================

alter table public.ai_runs add column if not exists channel text not null default 'lab';
alter table public.ai_runs add column if not exists client_hash text;
create index if not exists ai_runs_channel_created_idx on public.ai_runs (channel, created_at);

insert into public.ai_lab_settings (key, value, note) values
  ('ask_public_enabled', 'true'::jsonb, 'Ask the Shark for everyone (/ask). false switches it off at once.'),
  ('ask_per_visitor_day', '5'::jsonb, 'Questions per visitor (by address) per UK day. Chris, 2 Dec 2026.'),
  ('ask_daily_usd', '3'::jsonb, 'Public Ask spend per UK day; when reached Ask rests until tomorrow. Chris, 2 Dec 2026.'),
  ('ask_monthly_usd', '40'::jsonb, 'Public Ask spend per calendar month, separate from monthly_cost_limit_usd (the AI Lab). Chris, 2 Dec 2026.'),
  ('ask_public_prompt', '"ask_public_v1"'::jsonb, 'Prompt used by public Ask.')
on conflict (key) do nothing;

create table if not exists private.ask_public_admits (
  day date not null,
  client_hash text not null,
  n int not null default 0,
  primary key (day, client_hash)
);
revoke all on private.ask_public_admits from public, anon, authenticated;

-- Daily salt shared with the FPL lookup counts (private.fpl_lookup_salt).
create or replace function public.ask_public_admit(p_client text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  day_start timestamptz := (d::timestamp at time zone 'Europe/London');
  month_start timestamptz := (date_trunc('month', d)::timestamp at time zone 'Europe/London');
  s text; h text; used int;
  per_visitor int; day_cap numeric; month_cap numeric; enabled boolean;
  spent_day numeric; spent_month numeric;
  setting jsonb;
begin
  select coalesce((select value from public.ai_lab_settings where key = 'ask_public_enabled'), 'false'::jsonb)::text::boolean into enabled;
  if not enabled then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  per_visitor := coalesce((select value::text::int from public.ai_lab_settings where key = 'ask_per_visitor_day'), 5);
  day_cap := coalesce((select value::text::numeric from public.ai_lab_settings where key = 'ask_daily_usd'), 3);
  month_cap := coalesce((select value::text::numeric from public.ai_lab_settings where key = 'ask_monthly_usd'), 40);

  select coalesce(sum(cost_usd), 0) into spent_day from public.ai_runs where channel = 'public' and created_at >= day_start;
  select coalesce(sum(cost_usd), 0) into spent_month from public.ai_runs where channel = 'public' and created_at >= month_start;
  if spent_month >= month_cap then return jsonb_build_object('ok', false, 'reason', 'month_cap'); end if;
  if spent_day >= day_cap then return jsonb_build_object('ok', false, 'reason', 'day_cap'); end if;

  delete from private.fpl_lookup_salt where day < d;
  delete from private.ask_public_admits where day < d;
  insert into private.fpl_lookup_salt (day, salt) values (d, encode(extensions.gen_random_bytes(16), 'hex'))
  on conflict (day) do nothing;
  select salt into s from private.fpl_lookup_salt where day = d;
  h := md5(s || ':ask:' || coalesce(nullif(trim(p_client), ''), 'unknown'));

  select n into used from private.ask_public_admits where day = d and client_hash = h for update;
  if coalesce(used, 0) >= per_visitor then
    return jsonb_build_object('ok', false, 'reason', 'visitor_cap', 'limit', per_visitor);
  end if;
  insert into private.ask_public_admits (day, client_hash, n) values (d, h, 1)
  on conflict (day, client_hash) do update set n = ask_public_admits.n + 1;
  return jsonb_build_object('ok', true, 'client_hash', h, 'remaining', per_visitor - coalesce(used, 0) - 1, 'limit', per_visitor);
end;
$$;
revoke all on function public.ask_public_admit(text) from public, anon, authenticated;
grant execute on function public.ask_public_admit(text) to service_role;

-- The public prompt: analyst_v3 plus the public rules.
insert into public.ai_prompt_versions (prompt_id, body, notes)
select 'ask_public_v1',
  body || E'\n\nThis is Ask the Shark, open to every visitor of fixtureshark.com:\n'
       || E'- Never give betting tips or staking advice: no "bet on", "back", "lay", accumulators, stakes or value bets. You may quote FixtureShark''s model probabilities as estimates, and the bookmakers'' odds if a tool returns them, but never recommend a bet. If asked for a tip, say FixtureShark doesn''t give betting tips and offer the model''s view of the match instead.\n'
       || E'- Answer questions about football, FPL and the data on this site. For anything else (other topics, coding, personal advice) say briefly that Ask the Shark only answers questions about the site''s football and FPL data, with answer_type refused.\n'
       || E'- The tools cover English and European club football, FPL, club accounts and UK TV listings. They do not cover the NFL, tennis or international teams yet: say so if asked.\n'
       || E'- Keep the answer short: at most 120 words, plain text, the direct answer first.\n'
       || E'- In submit_answer, also give follow_ups: 2 or 3 short questions (under 12 words, written as the visitor would ask them) that take the answer further.',
  'Public Ask the Shark (2 Dec 2026): analyst_v3 plus no betting tips, scope, length, follow-ups.'
from public.ai_prompt_versions where prompt_id = 'analyst_v3'
on conflict (prompt_id) do nothing;
