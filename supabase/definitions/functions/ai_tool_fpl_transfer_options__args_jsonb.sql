-- Live definition exported from the database (function ai_tool_fpl_transfer_options(args jsonb)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_tool_fpl_transfer_options(args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  s jsonb; v_id bigint; v_season bigint := public.fpl_current_season_id(); outp jsonb; budget numeric; lim int; n int; v_gw int; res jsonb;
  want text := lower(trim(coalesce(args->>'player_out', '')));
begin
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if v_id is null then return jsonb_build_object('error', 'Pass entry_id: the FPL team ID.'); end if;
  if want = '' then return jsonb_build_object('error', 'Pass player_out: the player in the squad to sell.'); end if;
  n := least(greatest(coalesce((args->>'gameweeks')::int, 3), 1), 6);
  lim := least(greatest(coalesce((args->>'limit')::int, 5), 1), 10);
  s := private.ai_fpl_squad(v_id, n);
  if s ? 'error' then return s; end if;
  v_gw := (s->>'next_gameweek')::int;

  -- The player to sell must be in the squad (accents and case ignored).
  select x into outp from jsonb_array_elements(s->'rows') x
   where public.unaccent(lower(x->>'player')) = public.unaccent(want)
      or public.unaccent(lower(x->>'player')) like '%' || public.unaccent(want) || '%'
   order by (public.unaccent(lower(x->>'player')) = public.unaccent(want)) desc limit 1;
  if outp is null then
    return jsonb_build_object('error', format('%s is not in this squad. The squad is: %s.', args->>'player_out',
      (select string_agg(x->>'player', ', ') from jsonb_array_elements(s->'rows') x)));
  end if;
  budget := (outp->>'selling_price')::numeric + (s->>'bank')::numeric;

  with squad as (select (x->>'fpl_player_id')::int id, (x->>'fpl_team_id')::int club from jsonb_array_elements(s->'rows') x),
  clubs as (select club, count(*) c from squad where id <> (outp->>'fpl_player_id')::int group by club),
  cand as (
    select pl.fpl_player_id id, pl.web_name player, tm.display_name team, pl.fpl_team_id, round(pl.now_cost / 10.0, 1) price,
           pl.status fpl_status, pl.chance_of_playing_next_round, nullif(pl.news, '') news, pl.selected_by_percent
      from fpl_players pl left join teams tm on tm.team_id = pl.canonical_team_id
     where pl.season_id = v_season and pl.element_type = (outp->>'element_type')::int
       and pl.now_cost <= round(budget * 10) and pl.fpl_player_id not in (select id from squad)
       and coalesce((select c from clubs where clubs.club = pl.fpl_team_id), 0) < 3
       and pl.status not in ('u', 'n')
  ),
  proj as (
    select v.fpl_player_id id, sum(v.expected_fpl_points) xp, avg(v.start_probability) filter (where f.matchweek = v_gw) start1
      from fpl_projection_frontend_feed_v6 v join fixtures f on f.fixture_id = v.fixture_id
     where f.league_id = 1 and f.season_id = v_season and f.matchweek between v_gw and v_gw + n - 1
       and v.fpl_player_id in (select id from cand)
     group by v.fpl_player_id
  ),
  ranked as (
    select c.*, round(coalesce(p.xp, 0), 2) projected_over_gws, round(p.start1, 2) start_probability_next_gw,
           round(coalesce(p.xp, 0) - (outp->>'projected_over_gws')::numeric, 2) gain_over_player_out,
           private.social_next_fixtures(v_season, c.fpl_team_id, v_gw, n) next_fixtures
      from cand c left join proj p on p.id = c.id
     order by coalesce(p.xp, 0) desc, c.price limit lim
  )
  select jsonb_agg(to_jsonb(ranked) - 'id' - 'fpl_team_id' order by projected_over_gws desc, price) into res from ranked;

  return jsonb_build_object('tool', 'fpl_transfer_options',
    'source', jsonb_build_array('FPL public API (entry, picks, transfers)', 'fpl_players', 'fpl_projection_frontend_feed_v6'), 'as_of', now(), 'kind', 'mixed',
    'gameweeks', s->'gameweeks',
    'player_out', jsonb_build_object('player', outp->>'player', 'team', outp->>'team', 'position', outp->>'position',
      'selling_price', (outp->>'selling_price')::numeric, 'projected_over_gws', (outp->>'projected_over_gws')::numeric,
      'fpl_status', outp->>'fpl_status', 'news', outp->>'news'),
    'bank', (s->>'bank')::numeric, 'budget', budget,
    'leaders', jsonb_build_object(
      'best_replacement', res->0->>'player',
      'best_gain', (res->0->>'gain_over_player_out')::numeric,
      'any_improvement', coalesce((res->0->>'gain_over_player_out')::numeric, 0) > 0),
    'note', 'Same-position players the manager can afford (selling price of the player out plus the bank), not already in the squad, keeping at most 3 per club; ranked by FixtureShark projected points over gameweeks '
         || (s->>'gameweeks') || ' (model estimates). The squad is as at the last deadline. A transfer beyond the free ones costs 4 points; free transfers are not in FPL''s public data.',
    'rows', coalesce(res, '[]'::jsonb));
end;
$function$
;
