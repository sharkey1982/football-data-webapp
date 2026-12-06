-- Admin home, FPL IDs tab (Chris, 6 Dec 2026: "Why does the admin section not
-- have emails registered, fpl ids searched and ask questions asked?"): the
-- daily FPL team lookup counts from private.fpl_lookup_counts (20261202000000).
-- Only counts exist: the IDs themselves are never kept. is_admin() only.
-- Safe to re-run.
create or replace function public.admin_fpl_lookups(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'tool', tool, 'lookups', lookups, 'teams', teams) order by day desc, tool)
                        from private.fpl_lookup_counts
                       where day > (now() at time zone 'Europe/London')::date - greatest(1, least(p_days, 365))), '[]'::jsonb),
    'totals', coalesce((select jsonb_object_agg(tool, jsonb_build_object('lookups', l, 'team_days', t))
                          from (select tool, sum(lookups) l, sum(teams) t from private.fpl_lookup_counts group by tool) s), '{}'::jsonb));
end;
$$;
revoke all on function public.admin_fpl_lookups(int) from public, anon;
grant execute on function public.admin_fpl_lookups(int) to authenticated;
