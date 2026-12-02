-- ============================================================================
-- Captain picks on the FPL landing page (Matchday redesign, 2 Dec 2026): the
-- best few captains across the game for the next gameweek, the same figures
-- Ask the Shark's captain card shows (public.ai_tool_captain_options with no
-- FPL ID: from public.fpl_points_distribution). Public read. Safe to re-run.
-- ============================================================================
create or replace function public.fpl_captain_picks()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('kind', 'captain', 'gameweek', r->'gameweek', 'chosen_from', r->'chosen_from', 'options', r->'options')
    from (select public.ai_tool_captain_options('{"limit": 3}'::jsonb) r) x
   where not (r ? 'error');
$$;
revoke all on function public.fpl_captain_picks() from public;
grant execute on function public.fpl_captain_picks() to anon, authenticated, service_role;
