-- Live definition exported from the database (function ai_tool_get_fpl_team(args jsonb)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_tool_get_fpl_team(args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare s jsonb; rows jsonb; lead jsonb; v_id bigint;
begin
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if v_id is null then return jsonb_build_object('error', 'Pass entry_id: the FPL team ID (the number in the team''s web address).'); end if;
  s := private.ai_fpl_squad(v_id, (args->>'gameweeks')::int);
  if s ? 'error' then return s; end if;
  rows := s->'rows';
  with r as (select x from jsonb_array_elements(rows) x)
  select jsonb_build_object(
    'best_captain', (select jsonb_agg(x->>'player') from r where (x->>'starting')::boolean
                       and (x->>'projected_next_gw')::numeric = (select max((x->>'projected_next_gw')::numeric) from r where (x->>'starting')::boolean)),
    'current_captain', (select x->>'player' from r where (x->>'captain')::boolean),
    'lowest_projected_starters', (select jsonb_agg(p order by xp) from (
        select x->>'player' p, (x->>'projected_next_gw')::numeric xp from r
         where (x->>'starting')::boolean and (x->>'element_type')::int <> 1 order by 2 limit 2) z),
    'bench_projected_above_a_starter', (select jsonb_agg(x->>'player') from r
        where not (x->>'starting')::boolean and (x->>'element_type')::int <> 1
          and (x->>'projected_next_gw')::numeric > (select min((y->>'projected_next_gw')::numeric) from jsonb_array_elements(rows) y
                                                     where (y->>'starting')::boolean and (y->>'element_type')::int <> 1)),
    'flagged', (select jsonb_agg(jsonb_build_object('player', x->>'player', 'status', x->>'fpl_status', 'news', x->>'news'))
                  from r where x->>'fpl_status' <> 'a'),
    'squad_projected_next_gw_starting_xi', (select round(sum((x->>'projected_next_gw')::numeric), 1) from r where (x->>'starting')::boolean),
    'team_value', (select round(sum((x->>'price')::numeric), 1) from r))
  into lead;
  return jsonb_build_object('tool', 'get_fpl_team',
    'source', jsonb_build_array('FPL public API (entry, picks, transfers)', 'fpl_players', 'fpl_projection_frontend_feed_v6'), 'as_of', now(), 'kind', 'mixed',
    'entry', s->'entry', 'squad_gameweek', s->'squad_gameweek', 'next_gameweek', s->'next_gameweek', 'gameweeks', s->'gameweeks',
    'bank', s->'bank', 'active_chip_last_deadline', s->'active_chip_last_deadline', 'chips_used', s->'chips_used',
    'note', 'The squad is as it stood at the GW' || (s->>'squad_gameweek') || ' deadline; transfers made since then are not visible. '
         || 'price is the current FPL price; selling_price follows FPL''s rule from the price paid (estimated from the season-start price when the transfer history is not available). '
         || 'Free transfers are not in FPL''s public data. projected_* and start/minutes figures are FixtureShark model estimates (projected_over_gws sums gameweeks '
         || (s->>'gameweeks') || '); status, news and prices are FPL data. Use the leaders object for any best/lowest claim.',
    'leaders', lead, 'rows', rows);
end;
$function$
;
