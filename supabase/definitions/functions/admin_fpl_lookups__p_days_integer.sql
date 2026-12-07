-- Live definition exported from the database (function admin_fpl_lookups(p_days integer)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.admin_fpl_lookups(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'tool', tool, 'lookups', lookups, 'teams', teams) order by day desc, tool)
                        from private.fpl_lookup_counts
                       where day > (now() at time zone 'Europe/London')::date - greatest(1, least(p_days, 365))), '[]'::jsonb),
    'totals', coalesce((select jsonb_object_agg(tool, jsonb_build_object('lookups', l, 'team_days', t))
                          from (select tool, sum(lookups) l, sum(teams) t from private.fpl_lookup_counts group by tool) s), '{}'::jsonb));
end;
$function$
;
