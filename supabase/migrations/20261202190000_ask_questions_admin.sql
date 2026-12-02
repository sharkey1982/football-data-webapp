-- ============================================================================
-- Watching Ask the Shark (Chris, 2 Dec 2026: "Can we also monitor the
-- questions being asked on the ask bot?").
--
-- 1. public.admin_ask_questions(days): every public question in the period,
--    newest first (question, answer, how it went, tools used, cost, time,
--    a visitor tag that groups one visitor's questions within a day), and a
--    summary: questions and visitors today / 7 days / 30 days, spend today
--    and this month against the caps, refusals and errors. is_admin() only.
-- 2. The daily stats email gets a line: questions and visitors that day,
--    spend, and the first few questions.
-- Safe to re-run.
-- ============================================================================

create or replace function public.admin_ask_questions(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  day_start timestamptz := (d::timestamp at time zone 'Europe/London');
  month_start timestamptz := (date_trunc('month', d)::timestamp at time zone 'Europe/London');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'summary', (select jsonb_build_object(
        'today', count(*) filter (where created_at >= day_start),
        'visitors_today', count(distinct client_hash) filter (where created_at >= day_start),
        'week', count(*) filter (where created_at >= now() - interval '7 days'),
        'month_to_date', count(*) filter (where created_at >= month_start),
        'total', count(*),
        'refused', count(*) filter (where answer_type = 'refused'),
        'errors', count(*) filter (where error is not null),
        'spend_today', round(coalesce(sum(cost_usd) filter (where created_at >= day_start), 0), 2),
        'spend_month', round(coalesce(sum(cost_usd) filter (where created_at >= month_start), 0), 2),
        'cap_day', (select value from ai_lab_settings where key = 'ask_daily_usd'),
        'cap_month', (select value from ai_lab_settings where key = 'ask_monthly_usd'),
        'per_visitor', (select value from ai_lab_settings where key = 'ask_per_visitor_day'),
        'enabled', (select value from ai_lab_settings where key = 'ask_public_enabled'))
      from ai_runs where channel = 'public'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'run_id', r.run_id, 'at', r.created_at,
        'question', regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', ''),
        'fpl_id', (regexp_match(r.question, '^My FPL team ID is (\d+)\.'))[1],
        'answer', r.answer, 'answer_type', r.answer_type, 'error', r.error,
        'cost_usd', r.cost_usd, 'seconds', round(r.latency_ms / 1000.0, 1), 'rounds', r.rounds,
        'prompt', r.prompt_id,
        'visitor', left(r.client_hash, 6),
        'tools', (select jsonb_agg(distinct s.tool_name) from ai_run_steps s
                   where s.run_id = r.run_id and s.tool_name not in ('submit_answer', 'find_entity', 'link_pages')))
        order by r.created_at desc)
      from ai_runs r
     where r.channel = 'public' and r.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_ask_questions(int) from public, anon;
grant execute on function public.admin_ask_questions(int) to authenticated;

create or replace function private.digest_ask_line(p_day date)
returns text language sql stable security definer set search_path = '' as $$
  with r as (
    select question, client_hash, cost_usd, answer_type
      from public.ai_runs
     where channel = 'public' and (created_at at time zone 'Europe/London')::date = p_day
  )
  select case when (select count(*) from r) = 0 then 'Ask the Shark, ' || to_char(p_day, 'Dy FMDD Mon') || ': no questions.'
    else format('Ask the Shark, %s: %s from %s (%s refused), $%s. %s',
      to_char(p_day, 'Dy FMDD Mon'),
      private.digest_n((select count(*) from r), 'question'),
      private.digest_n((select count(distinct client_hash) from r), 'visitor'),
      (select count(*) from r where answer_type = 'refused'),
      (select to_char(coalesce(sum(cost_usd), 0), 'FM990.00') from r),
      (select 'Asked: ' || string_agg('"' || left(regexp_replace(question, '^My FPL team ID is \d+\.\s*', ''), 80) || '"', '; ')
         from (select question from r limit 5) x)) end;
$$;
revoke all on function private.digest_ask_line(date) from public, anon, authenticated;

create or replace function private.digest_real_visitors(p_digest jsonb, p_day date)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  d date; e bigint; s bigint; u bigint; e7 bigint; s7 bigint; u7 bigint;
  ai bigint; xx bigint; gs bigint; dir bigint; ai7 bigint;
  v_lines jsonb; v_head text; v_new jsonb; v_fpl text;
begin
  -- The newest day that was complete when copied (a day copied on itself is
  -- still in progress).
  select max(date) into d from ga.daily_totals
   where date <= p_day and date < (fetched_at at time zone 'Europe/London')::date;
  if d is null then return p_digest; end if;

  select coalesce(sum(engaged_sessions), 0), coalesce(sum(sessions), 0), coalesce(sum(active_users), 0) into e, s, u
    from ga.daily_totals where date = d;
  select coalesce(sum(engaged_sessions), 0), coalesce(sum(sessions), 0), coalesce(sum(active_users), 0) into e7, s7, u7
    from ga.daily_totals where date > d - 7 and date <= d;
  select coalesce(sum(sessions) filter (where channel_group = 'AI Assistant' or source ~* '(chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|deepseek|meta\.ai)'), 0),
         coalesce(sum(sessions) filter (where source ~* '^(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)$'), 0),
         coalesce(sum(sessions) filter (where source = 'google' and medium = 'organic'), 0),
         coalesce(sum(sessions) filter (where channel_group = 'Direct'), 0)
    into ai, xx, gs, dir from ga.daily_by_channel where date = d;
  select coalesce(sum(sessions) filter (where channel_group = 'AI Assistant' or source ~* '(chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|deepseek|meta\.ai)'), 0)
    into ai7 from ga.daily_by_channel where date > d - 7 and date <= d;

  v_new := jsonb_build_array(
    format('Visitors, %s%s: %s (%s, %s engaged). Last 7 days: %s, %s (%s engaged).',
      to_char(d, 'Dy FMDD Mon'), case when d < p_day then ' (latest complete Google Analytics day)' else '' end,
      private.digest_n(u, 'visitor'), private.digest_n(s, 'session'), private.digest_int(e),
      private.digest_n(u7, 'visitor'), private.digest_n(s7, 'session'), private.digest_int(e7)),
    format('Where they came from that day: AI assistants %s, X %s, Google search %s, direct %s. AI assistants over 7 days: %s.',
      private.digest_int(ai), private.digest_int(xx), private.digest_int(gs), private.digest_int(dir), private.digest_n(ai7, 'session')),
    'Google Analytics counts only people who accept cookies; visitors are its "Active users" (7-day figure adds up the days, so a returning visitor counts once a day); engaged means 10+ seconds or 2+ pages. Cloudflare below counts all traffic, including crawlers.');

  -- FPL team lookups on the digest day and the 7 days to it (20261202000000).
  v_fpl := private.digest_fpl_lookups(p_day);
  if v_fpl is not null then v_new := v_new || to_jsonb(v_fpl); end if;
  -- Ask the Shark questions on the digest day (20261202190000).
  v_fpl := private.digest_ask_line(p_day);
  if v_fpl is not null then v_new := v_new || to_jsonb(v_fpl); end if;

  select jsonb_agg(case when x.e->>'key' = 'traffic' then
           jsonb_set(x.e, '{lines}', v_new || coalesce((
             select jsonb_agg(to_jsonb(replace(l.v, '(Cloudflare, every visitor)', '(Cloudflare: all traffic, including bots)')) order by l.o)
               from jsonb_array_elements_text(x.e->'lines') with ordinality l(v, o)
              where l.v not like 'Google Analytics, latest complete day%'), '[]'::jsonb))
         else x.e end order by x.o)
    into v_lines
    from jsonb_array_elements(p_digest->'sections') with ordinality x(e, o);
  if v_lines is null then return p_digest; end if;

  v_head := regexp_replace(coalesce(p_digest->>'headline', ''), '([0-9,]+ visits?)\M',
              format('%s on %s (\1 incl. bots)', private.digest_n(u, 'GA visitor'), to_char(d, 'FMDD Mon')));
  return jsonb_set(jsonb_set(p_digest, '{sections}', v_lines), '{headline}', to_jsonb(v_head));
end;
$function$;
