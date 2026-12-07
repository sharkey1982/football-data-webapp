-- Live definition exported from the database (function admin_home()).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.admin_home()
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
    'ask', (select jsonb_build_object(
        'today', count(*) filter (where created_at >= day_start),
        'visitors_today', count(distinct client_hash) filter (where created_at >= day_start),
        'week', count(*) filter (where created_at >= now() - interval '7 days'),
        'total', count(*),
        'from_cache', count(*) filter (where cached_from is not null),
        'spend_today', round(coalesce(sum(cost_usd) filter (where created_at >= day_start), 0), 2),
        'spend_month', round(coalesce(sum(cost_usd) filter (where created_at >= month_start), 0), 2),
        'saved_by_cache', round(coalesce((select sum(o.cost_usd) from ai_runs c join ai_runs o on o.run_id = c.cached_from
                                           where c.channel = 'public' and c.created_at >= month_start), 0), 2),
        'cap_day', (select value from ai_lab_settings where key = 'ask_daily_usd'),
        'cap_month', (select value from ai_lab_settings where key = 'ask_monthly_usd'),
        'cache_hours', (select value from ai_lab_settings where key = 'ask_cache_hours'))
      from ai_runs where channel = 'public'),
    -- Not fully answered in the last 30 days: refused, partial, failed, or
    -- answered without any data tool. One line per distinct question.
    'needs_work', coalesce((select jsonb_agg(x order by x->>'last_at' desc) from (
        select jsonb_build_object(
          'question', (array_agg(regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', '') order by r.created_at desc))[1],
          'times', count(*),
          'last_at', max(r.created_at),
          'how', (array_agg(case when r.error is not null then 'error'
                                  when r.answer_type in ('refused', 'partial') then r.answer_type
                                  else 'no data' end order by r.created_at desc))[1],
          'run_id', max(r.run_id)) x
          from ai_runs r
         where r.channel = 'public' and r.cached_from is null and r.created_at >= now() - interval '30 days'
           and (r.error is not null or r.answer_type in ('refused', 'partial')
                or not exists (select 1 from ai_run_steps s where s.run_id = r.run_id
                                and s.error is null and s.tool_name not in ('submit_answer', 'find_entity', 'link_pages')))
         group by coalesce(r.question_key, r.question)
         limit 50) q), '[]'::jsonb),
    'repeated', coalesce((select jsonb_agg(x order by (x->>'times')::int desc) from (
        select jsonb_build_object(
          'question', (array_agg(regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', '') order by r.created_at desc))[1],
          'times', count(*),
          'from_cache', count(*) filter (where r.cached_from is not null)) x
          from ai_runs r
         where r.channel = 'public' and r.created_at >= now() - interval '30 days' and r.question_key is not null
         group by r.question_key
        having count(*) > 1
         order by count(*) desc
         limit 10) q), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
        select jsonb_build_object(
          'run_id', r.run_id, 'at', r.created_at,
          'question', regexp_replace(r.question, '^My FPL team ID is \d+\.\s*', ''),
          'how', case when r.error is not null then 'error' when r.cached_from is not null then 'from cache'
                      else coalesce(r.answer_type, 'answered') end,
          'cost_usd', r.cost_usd) x
          from ai_runs r where r.channel = 'public'
         order by r.created_at desc limit 10) q), '[]'::jsonb),
    'signups', (select jsonb_build_object(
        'confirmed', count(*) filter (where status = 'confirmed'),
        'pending', count(*) filter (where status = 'pending'),
        'rows', coalesce(jsonb_agg(jsonb_build_object(
                  'email', private.mask_email(email), 'status', status, 'at', created_at,
                  'fpl', fpl_entry_id is not null) order by created_at desc), '[]'::jsonb))
      from private.email_subscribers),
    'accounts', (select jsonb_build_object(
        'count', count(*),
        'rows', coalesce(jsonb_agg(jsonb_build_object(
                  'email', private.mask_email(email), 'admin', is_admin, 'at', created_at) order by created_at desc), '[]'::jsonb))
      from app_users));
end;
$function$
;
