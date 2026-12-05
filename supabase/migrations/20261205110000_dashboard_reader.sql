-- A read-only login for the DataShark /traffic page (5 Dec 2026, Chris). Until now the dashboard read each
-- site's run logs and Claude spend through the Supabase connector; on DataShark a GitHub workflow in the datashark
-- repo copies them every 2 hours. That workflow connects as dashboard_reader, which can do one thing here: run
-- public.dashboard_ops(days). It owns nothing, can't read a table directly and
-- every transaction is read-only, so the datashark repo never holds this site's full database connection.

-- 1. The login. Its password is made here and kept only in this database's Vault (secret
--    dashboard_reader_password): never in a file or a log. Chris copies it from the Vault page into the
--    datashark repo's secret. Re-runnable: an existing login is left as it is.
do $do$
declare pw text;
begin
  if not exists (select 1 from pg_roles where rolname = 'dashboard_reader') then
    pw := md5(random()::text || clock_timestamp()::text) || md5(random()::text || pg_backend_pid()::text);
    execute format('create role dashboard_reader login noinherit password %L', pw);
    perform vault.create_secret(pw, 'dashboard_reader_password',
      'Password for the dashboard_reader login, which only runs public.dashboard_ops (and the traffic hub on moatshark). Copy it into the datashark repo secret for this site.');
  end if;
end
$do$;
alter role dashboard_reader set statement_timeout = '60s';
alter role dashboard_reader set default_transaction_read_only = on;
-- 2. What the DataShark /traffic page needs from this database, in one read: ai_fixtureshark, fresh_fixtureshark.
create or replace function public.dashboard_ops(p_days integer default 28)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select jsonb_build_object(
    'ai_fixtureshark', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
select * from (
select (created_at at time zone 'Europe/London')::date::text as date, 'fixtureshark' as site,
       case channel when 'public' then 'Ask FixtureShark' when 'lab' then 'AI Lab tests' else coalesce(channel, 'Other') end as feature,
       model, count(*)::int as calls, coalesce(sum(input_tokens),0)::bigint as input_tokens, coalesce(sum(output_tokens),0)::bigint as output_tokens,
       round(coalesce(sum(cost_usd),0)::numeric, 4) as cost_usd
  from public.ai_runs where created_at >= now() - interval '1 day' * p_days * 2 - interval '1 day' group by 1,2,3,4
union all
select (started_at at time zone 'Europe/London')::date::text, 'fixtureshark', 'X reply drafts', 'claude', count(*)::int, 0, 0, round(sum(llm_cost_usd)::numeric, 4)
  from public.social_reply_runs where llm_cost_usd > 0 and started_at >= now() - interval '1 day' * p_days * 2 - interval '1 day' group by 1
union all
select (spent_at at time zone 'Europe/London')::date::text, 'fixtureshark', 'FPL evals', source, count(*)::int, 0, 0, round(sum(cost_usd)::numeric, 4)
  from public.ai_external_spend where spent_at >= now() - interval '1 day' * p_days * 2 - interval '1 day' group by 1, 4
) x order by date
    ) x),
    'fresh_fixtureshark', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
with runs as (
  select 'Job: ' || job_name as item, coalesce(finished_at, started_at) as at, status, error_message as err from public.pipeline_runs where started_at >= now() - interval '45 days'
  union all select 'Results (' || coalesce(source_name, '?') || ')', coalesce(finished_at, started_at), status, error_message from public.result_ingestion_runs where started_at >= now() - interval '45 days'
  union all select 'FPL data', coalesce(completed_at, started_at), status, error_message from public.fpl_ingestion_runs where started_at >= now() - interval '45 days'
  union all select 'Match import', coalesce(finished_at, started_at), status, error_message from public.match_import_runs where started_at >= now() - interval '45 days'
),
gaps as (select item, at, status, err, extract(epoch from at - lag(at) over (partition by item order by at)) / 3600 as gap_h from runs),
agg as (
  select item,
    max(at) filter (where status in ('success', 'succeeded', 'ok', 'completed', 'done')) as last_ok_at,
    (array_agg(status order by at desc))[1] as last_status,
    (array_agg(left(err, 160) order by at desc))[1] as last_error,
    max(at) as last_run_at,
    count(*) as runs_45d,
    percentile_cont(0.5) within group (order by gap_h) as median_gap_h
  from gaps group by item)
select 'fixtureshark' as site, item, last_ok_at, last_run_at, last_status, last_error, runs_45d,
       round(greatest(26, 2.5 * coalesce(median_gap_h, 24))::numeric, 1) as expect_hours
from agg where runs_45d > 1 or last_run_at >= now() - interval '14 days' order by item
    ) x)
  )
$fn$;
revoke all on function public.dashboard_ops(integer) from public, anon, authenticated;
grant execute on function public.dashboard_ops(integer) to service_role, dashboard_reader;
grant usage on schema public to dashboard_reader;

