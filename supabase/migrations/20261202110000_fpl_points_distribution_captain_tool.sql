-- ============================================================================
-- Each player's simulated spread of points, and a captaincy tool for Ask the
-- Shark (Chris, 2 Dec 2026, on a captaincy answer: "Basic projections plus a
-- distribution of the possibilities, plus the top 2/3 alternatives. Plus a
-- link to a page on the site that provides more detail then some follow up
-- refinement questions").
--
-- 1. public.fpl_points_distribution: written by scripts/fpl_points_distribution.py
--    (FPL projections pipeline, after pass 2) for the next three gameweeks:
--    20,000 simulated gameweeks per player (the gameweek preview's simulation).
-- 2. public.fpl_points_distribution_store(season, gw, model, rows): replaces a
--    gameweek's rows. Service role / owner only.
-- 3. public.ai_tool_captain_options(args): the best captain and the next
--    options (from the visitor's squad when an FPL ID is given, else the whole
--    game), each with fixture, projected points, start chance, chance of a
--    goal or assist, the middle 80% range and median, chance of 2 or fewer and
--    of 10 or more, and the chance he scores the most of the group (drawn from
--    each player's stored percentiles, 4,000 draws, players independent).
--    Also the pages that go deeper.
-- 4. Prompt ask_public_v3: the answer card shows the figures, so the words
--    give the insight; never name tools or fields.
-- Safe to re-run.
-- ============================================================================

create table if not exists public.fpl_points_distribution (
  season_id bigint not null,
  fpl_event_id int not null,
  fpl_player_id int not null,
  model_version text,
  generated_at timestamptz not null default now(),
  xpts numeric, mean numeric,
  p10 numeric, p25 numeric, p50 numeric, p75 numeric, p90 numeric,
  p_blank numeric, p_return numeric, p_haul numeric,
  q numeric[] not null,
  primary key (season_id, fpl_event_id, fpl_player_id)
);
alter table public.fpl_points_distribution enable row level security;
drop policy if exists fpl_points_distribution_read on public.fpl_points_distribution;
create policy fpl_points_distribution_read on public.fpl_points_distribution for select using (true);
grant select on public.fpl_points_distribution to anon, authenticated;

create or replace function public.fpl_points_distribution_store(p_season bigint, p_gw int, p_model text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  delete from public.fpl_points_distribution where season_id = p_season and fpl_event_id = p_gw;
  insert into public.fpl_points_distribution (season_id, fpl_event_id, fpl_player_id, model_version, generated_at, xpts, mean,
         p10, p25, p50, p75, p90, p_blank, p_return, p_haul, q)
  select p_season, p_gw, (r->>'fpl_player_id')::int, p_model, now(), (r->>'xpts')::numeric, (r->>'mean')::numeric,
         (r->>'p10')::numeric, (r->>'p25')::numeric, (r->>'p50')::numeric, (r->>'p75')::numeric, (r->>'p90')::numeric,
         (r->>'p_blank')::numeric, (r->>'p_return')::numeric, (r->>'p_haul')::numeric,
         array(select x::numeric from jsonb_array_elements_text(r->'q') x)
    from jsonb_array_elements(p_rows) r;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.fpl_points_distribution_store(bigint, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.fpl_points_distribution_store(bigint, int, text, jsonb) to service_role;

-- ---------------------------------------------------------------- captain_options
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
           'player', o.web_name, 'fpl_player_id', o.id, 'fixture', private.social_next_fixtures(v_season, o.fpl_team_id, v_gw, 1),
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

-- ---------------------------------------------------------------- prompt v3
insert into public.ai_prompt_versions (prompt_id, body, notes)
select 'ask_public_v3',
  body || E'\n- Never mention tool names, field names or internal labels (no "leaders", "best_captain", "projected_next_gw" and so on): write as a person would.\n'
       || E'- For captaincy questions call captain_options (with the FPL team ID when given). The visitor sees its options as a card with each player''s range, so don''t list every figure: in two or three sentences say who to captain and why (fixture, how likely he is to return, how close the alternatives are), and when the call is close, say so. Name the top two or three alternatives.\n'
       || E'- Call link_pages with the one or two pages from your tool results (or the site''s pages) that go deeper.\n'
       || E'- Make the follow-ups refine the question: a different gameweek range, the vice-captain, a safer or a riskier pick, a named comparison.',
  'ask_public_v2 plus: no internal names; captain_options card; link_pages; refining follow-ups (Chris, 2 Dec 2026).'
from public.ai_prompt_versions where prompt_id = 'ask_public_v2'
on conflict (prompt_id) do nothing;
