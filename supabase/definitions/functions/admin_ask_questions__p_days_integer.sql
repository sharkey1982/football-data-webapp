-- Live definition exported from the database (function admin_ask_questions(p_days integer)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.admin_ask_questions(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
        'from_cache', count(*) filter (where cached_from is not null),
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
        'cached', r.cached_from is not null,
        'tools', (select jsonb_agg(distinct s.tool_name) from ai_run_steps s
                   where s.run_id = r.run_id and s.tool_name not in ('submit_answer', 'find_entity', 'link_pages')))
        order by r.created_at desc)
      from ai_runs r
     where r.channel = 'public' and r.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))), '[]'::jsonb));
end;
$function$
;
