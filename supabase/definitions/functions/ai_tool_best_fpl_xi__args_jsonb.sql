-- Live definition exported from the database (function ai_tool_best_fpl_xi(args jsonb)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_tool_best_fpl_xi(args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_season bigint := public.fpl_current_season_id();
  v_gw int; v_id bigint; s jsonb := null; v_mode text;
  pool jsonb; best jsonb := null; best_total numeric := -1;
  d int; m int; f int; quota jsonb; picked jsonb; clubs jsonb; tot numeric; c jsonb; pos text; club text;
  pages jsonb; bench jsonb; v_label text;
begin
  select min(fpl_event_id) into v_gw from fpl_gameweeks where season_id = v_season and deadline_time > now();
  begin v_gw := coalesce((args->>'gameweek')::int, v_gw); exception when others then null; end;
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if not exists (select 1 from fpl_points_distribution where season_id = v_season and fpl_event_id = v_gw) then
    return jsonb_build_object('error', 'No simulated points for GW' || v_gw || ' yet.');
  end if;

  if v_id is not null then
    s := private.ai_fpl_squad(v_id, 1);
    if s ? 'error' then return s; end if;
    v_mode := 'your squad';
  else
    v_mode := 'every player, regardless of price (at most 3 per club)';
  end if;

  -- Candidates, best first: the squad's 15, or the top 120 by simulated average.
  select jsonb_agg(x order by (x->>'points')::numeric desc) into pool from (
    select jsonb_build_object(
      'id', pl.fpl_player_id, 'player', pl.web_name, 'team', t.name, 'club', pl.fpl_team_id::text,
      'pos', (array['GK','DEF','MID','FWD'])[pl.element_type], 'price', round(pl.now_cost / 10.0, 1),
      'points', round(pd.mean, 2), 'range_10_to_90', jsonb_build_array(round(pd.p10), round(pd.p90)),
      'chance_2_or_fewer', round(pd.p_blank, 2), 'fixture', private.ai_fixture_label(v_season, pl.fpl_team_id, v_gw),
      'fpl_status', pl.status, 'news', nullif(pl.news, '')) x
      from fpl_points_distribution pd
      join fpl_players pl on pl.season_id = pd.season_id and pl.fpl_player_id = pd.fpl_player_id
      join fpl_teams t on t.season_id = pl.season_id and t.fpl_team_id = pl.fpl_team_id
     where pd.season_id = v_season and pd.fpl_event_id = v_gw
       and (v_id is null or pd.fpl_player_id in (select (r->>'fpl_player_id')::int from jsonb_array_elements(s->'rows') r))
     order by pd.mean desc
     limit case when v_id is null then 120 else 15 end) q;
  if pool is null then return jsonb_build_object('error', 'No projections for these players in GW' || v_gw || '.'); end if;

  -- Every legal formation; within each, best first with the quota and club cap.
  for d in 3..5 loop for m in 2..5 loop
    f := 10 - d - m;
    continue when f < 1 or f > 3;
    quota := jsonb_build_object('GK', 1, 'DEF', d, 'MID', m, 'FWD', f);
    picked := '[]'::jsonb; clubs := '{}'::jsonb; tot := 0;
    for c in select value from jsonb_array_elements(pool) loop
      pos := c->>'pos'; club := c->>'club';
      continue when (quota->>pos)::int <= 0;
      continue when v_id is null and coalesce((clubs->>club)::int, 0) >= 3;
      picked := picked || jsonb_build_array(c);
      quota := jsonb_set(quota, array[pos], to_jsonb((quota->>pos)::int - 1));
      clubs := jsonb_set(clubs, array[club], to_jsonb(coalesce((clubs->>club)::int, 0) + 1));
      tot := tot + (c->>'points')::numeric;
      exit when jsonb_array_length(picked) = 11;
    end loop;
    if jsonb_array_length(picked) = 11 and tot > best_total then
      best_total := tot;
      best := jsonb_build_object('formation', d || '-' || m || '-' || f, 'xi', picked);
    end if;
  end loop; end loop;
  if best is null then return jsonb_build_object('error', 'No legal XI from these players.'); end if;

  -- The squad's bench: the four left out, keeper first, then by points.
  if v_id is not null then
    select jsonb_agg(b.value order by (b.value->>'pos' = 'GK') desc, (b.value->>'points')::numeric desc) into bench
      from jsonb_array_elements(pool) b
     where (b.value->>'id')::int not in (select (x->>'id')::int from jsonb_array_elements(best->'xi') x);
  end if;

  select season_label into v_label from fpl_gameweek_reports_latest
   where season_id = v_season and fpl_event_id = v_gw and kind = 'preview' and published_at is not null limit 1;
  pages := case when v_id is not null then jsonb_build_array(jsonb_build_object('path', '/fpl/rate-my-team?id=' || v_id, 'label', 'Rate My Team: your whole squad'))
                else jsonb_build_array(jsonb_build_object('path', '/fpl/optimal-squad', 'label', 'Optimiser: the best squad for your budget')) end
        || jsonb_build_array(jsonb_build_object('path', '/fpl/player-points', 'label', 'Every player''s projections'));

  return jsonb_build_object('tool', 'best_fpl_xi', 'kind', 'model', 'as_of', now(),
    'source', jsonb_build_array('fpl_points_distribution (20,000 simulated gameweeks per player)'),
    'gameweek', v_gw, 'chosen_from', v_mode, 'squad_gameweek', s->'squad_gameweek',
    'formation', best->'formation', 'xi', best->'xi', 'bench', bench,
    'total_points', round(best_total, 1),
    'captain', (select x->>'player' from jsonb_array_elements(best->'xi') x order by (x->>'points')::numeric desc limit 1),
    'xi_cost', (select round(sum((x->>'price')::numeric), 1) from jsonb_array_elements(best->'xi') x),
    'note', 'Model estimates for GW' || v_gw || ', before the captain''s doubling. The best formation is chosen from every legal one. '
         || case when v_id is not null then 'From the squad as it stood at the GW' || (s->>'squad_gameweek') || ' deadline; transfers made since are not included.'
                 else 'Ignores price: for a team within a budget use optimal_fpl_squad.' end,
    'pages', pages);
end;
$function$
;
