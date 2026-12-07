-- Live definition exported from the database (function ask_public_admit(p_client text)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ask_public_admit(p_client text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
