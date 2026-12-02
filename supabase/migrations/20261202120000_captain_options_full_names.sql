-- ============================================================================
-- Ask the Shark said Haaland was "away at Bournemouth" for GW14 when it is
-- Brentford: captain_options gave the fixture as "BRE (A)" and the model
-- guessed the club. Fixtures now go out with full club names ("Brentford
-- (away)"). Safe to re-run.
-- ============================================================================
create or replace function private.ai_fixture_label(p_season bigint, p_team int, p_gw int)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select string_agg(case when f.fpl_home_team_id = p_team then a.name || ' (home)' else h.name || ' (away)' end, ' and '
                    order by f.kickoff_time)
    from public.fpl_fixtures f
    join public.fpl_teams h on h.season_id = f.season_id and h.fpl_team_id = f.fpl_home_team_id
    join public.fpl_teams a on a.season_id = f.season_id and a.fpl_team_id = f.fpl_away_team_id
   where f.season_id = p_season and f.fpl_event_id = p_gw and p_team in (f.fpl_home_team_id, f.fpl_away_team_id);
$$;
revoke all on function private.ai_fixture_label(bigint, int, int) from public, anon, authenticated;

create or replace function public.ai_tool_captain_options(args jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_season bigint := public.fpl_current_season_id();
  v_gw int; v_id bigint; v_n int := least(greatest(coalesce((args->>'limit')::int, 4), 2), 5);
  s jsonb := null; cands jsonb; rows jsonb; v_label text; pages jsonb; v_from text;
begin
  select min(fpl_event_id) into v_gw from fpl_gameweeks where season_id = v_season and deadline_time > now();
  begin v_gw := coalesce((args->>'gameweek')::int, v_gw); exception when others then null; end;
  begin v_id := (args->>'entry_id')::bigint; exception when others then v_id := null; end;
  if not exists (select 1 from fpl_points_distribution where season_id = v_season and fpl_event_id = v_gw) then
    return jsonb_build_object('error', 'No simulated points for GW' || v_gw || ' yet (they are made after each projections run).');
  end if;

  -- Candidates: the squad's starting XI (FPL ID given), else everyone.
  if v_id is not null then
    s := private.ai_fpl_squad(v_id, 1);
    if s ? 'error' then return s; end if;
    select jsonb_agg(jsonb_build_object('id', (x->>'fpl_player_id')::int, 'captain', (x->>'captain')::boolean,
                                        'vice', (x->>'vice_captain')::boolean))
      into cands from jsonb_array_elements(s->'rows') x where (x->>'starting')::boolean;
    v_from := 'your starting XI';
  else
    select jsonb_agg(jsonb_build_object('id', fpl_player_id, 'captain', false, 'vice', false))
      into cands from fpl_points_distribution where season_id = v_season and fpl_event_id = v_gw;
    v_from := 'every player';
  end if;

  perform setseed(0.4242);
  with c as (
    select (x->>'id')::int id, (x->>'captain')::boolean cap, (x->>'vice')::boolean vice from jsonb_array_elements(cands) x
  ),
  d as (
    select c.id, c.cap, c.vice, pd.*, pl.web_name, pl.fpl_team_id, pl.status, nullif(pl.news, '') news,
           row_number() over (order by pd.mean desc) rk
      from c join fpl_points_distribution pd on pd.season_id = v_season and pd.fpl_event_id = v_gw and pd.fpl_player_id = c.id
      join fpl_players pl on pl.season_id = v_season and pl.fpl_player_id = c.id
  ),
  -- The options: the best few, plus the current captain if he isn't among them.
  opts as (select * from d where rk <= v_n or cap),
  w as (select generate_series(1, 4000) w),
  draws as (select w.w, o.id, o.q[1 + floor(random() * 101)::int] v from w cross join opts o),
  best as (select distinct on (w) w, id from draws order by w, v desc, random()),
  top as (select id, count(*) / 4000.0 share from best group by id),
  st as (
    select v.fpl_player_id id, avg(v.start_probability) sp
      from fpl_projection_frontend_feed_v6 v join fixtures f on f.fixture_id = v.fixture_id
     where f.league_id = 1 and f.season_id = v_season and f.matchweek = v_gw and v.fpl_player_id in (select id from opts)
     group by 1
  )
  select jsonb_agg(jsonb_build_object(
           'player', o.web_name, 'fpl_player_id', o.id, 'fixture', private.ai_fixture_label(v_season, o.fpl_team_id, v_gw),
           'projected_points', round(o.mean, 2), 'start_chance', round(st.sp, 2),
           'chance_goal_or_assist', round(o.p_return, 2), 'median', round(o.p50), 'range_10_to_90', jsonb_build_array(round(o.p10), round(o.p90)),
           'quartiles', jsonb_build_array(round(o.p25), round(o.p75)),
           'chance_2_or_fewer', round(o.p_blank, 2), 'chance_10_plus', round(o.p_haul, 2),
           'chance_most_points_of_these', round(coalesce(t.share, 0), 2),
           'is_current_captain', o.cap, 'is_vice_captain', o.vice, 'fpl_status', o.status, 'news', o.news) order by o.mean desc)
    into rows
    from opts o left join top t on t.id = o.id left join st on st.id = o.id;

  select season_label into v_label from fpl_gameweek_reports_latest
   where season_id = v_season and fpl_event_id = v_gw and kind = 'preview' and published_at is not null limit 1;
  pages := jsonb_build_array(jsonb_build_object('path', '/fpl/player-points', 'label', 'Every player''s projections, with the captain planner'))
        || case when v_label is not null then jsonb_build_array(jsonb_build_object('path', '/fpl/gameweek/' || v_label || '/' || v_gw || '/preview',
                                                                                  'label', 'GW' || v_gw || ' preview: captaincy and the ranges'))
                else '[]'::jsonb end
        || case when v_id is not null then jsonb_build_array(jsonb_build_object('path', '/fpl/rate-my-team?id=' || v_id, 'label', 'Rate My Team: your whole squad'))
                else '[]'::jsonb end
        || jsonb_build_array(jsonb_build_object('path', '/fpl/articles/always-captain-the-top-pick', 'label', 'Should you always captain the top pick?'));

  return jsonb_build_object('tool', 'captain_options', 'kind', 'model', 'as_of', now(),
    'source', jsonb_build_array('fpl_points_distribution (20,000 simulated gameweeks per player)', 'fpl_projection_frontend_feed_v6'),
    'gameweek', v_gw, 'chosen_from', v_from,
    'squad_gameweek', s->'squad_gameweek',
    'note', 'Model estimates. projected_points is the average of 20,000 simulated gameweeks; range_10_to_90 is the middle 80% of outcomes; '
         || 'chance_most_points_of_these compares only the options listed (draws treat players as independent). Rows are best first. '
         || case when v_id is not null then 'The squad is as it stood at the GW' || (s->>'squad_gameweek') || ' deadline. ' else '' end
         || 'Points before the captain''s doubling.',
    'options', coalesce(rows, '[]'::jsonb), 'pages', pages);
end;
$$;
revoke all on function public.ai_tool_captain_options(jsonb) from public, anon, authenticated;
grant execute on function public.ai_tool_captain_options(jsonb) to service_role;
