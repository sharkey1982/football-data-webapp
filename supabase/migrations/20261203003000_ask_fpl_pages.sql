-- ============================================================================
-- Ask the Shark: the FPL pages (Chris, 2 Dec 2026: "Fpl is the most important
-- ask section"). Builds on 20261202233000_ask_site_pages_registry.sql.
--
-- 1. Sources can be database functions as well as tables: ai_data_sources
--    gets kind ('table' | 'rpc') and args: each argument's type, what it
--    means, whether it's required, and a default as a SQL expression written
--    here (e.g. the current FPL season), resolved by ai_data_source_spec.
--    A function's columns are its RETURNS TABLE columns. ai-lab-run calls the
--    function with the anon key, then applies columns, filters and order.
-- 2. The FPL pages Ask couldn't answer: injuries, price changes, set pieces,
--    team of the week, model XI accuracy, value, gameweek news, minutes
--    outlook and predicted line-ups, gameweek log, squad of the season,
--    set-and-forget XI, scoring rules, most-owned, player scout, FPL Live.
-- 3. Coverage questions P27-P43, one per FPL page.
-- Service role only, as before. Safe to re-run.
-- ============================================================================

alter table public.ai_data_sources add column if not exists kind text not null default 'table';
alter table public.ai_data_sources add column if not exists args jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.ai_data_sources add constraint ai_data_sources_kind_chk check (kind in ('table', 'rpc'));
exception when duplicate_object then null; end $$;

-- Columns: a table's columns, or a function's RETURNS TABLE columns.
create or replace function private.ai_source_columns(p_source text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.ai_data_sources;
begin
  select * into s from public.ai_data_sources where source = p_source;
  if not found then return '[]'::jsonb; end if;
  if s.kind = 'rpc' then
    return (select coalesce(jsonb_agg(x.name || ':' || format_type(x.typ, null) order by x.ord), '[]'::jsonb)
              from pg_proc p
              join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
              cross join lateral unnest(p.proargnames, coalesce(p.proallargtypes, p.proargtypes::oid[]), p.proargmodes)
                with ordinality as x(name, typ, mode, ord)
             where p.proname = p_source and x.mode = 't' and not (x.name = any (s.exclude)));
  end if;
  return (select coalesce(jsonb_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) order by a.attnum), '[]'::jsonb)
            from pg_attribute a
            join pg_class c on c.oid = a.attrelid
            join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
           where c.relname = p_source and a.attnum > 0 and not a.attisdropped and not (a.attname = any (s.exclude)));
end;
$$;
revoke all on function private.ai_source_columns(text) from public, anon, authenticated;

-- Arguments with their defaults worked out now (defaults are SQL written in
-- this migration, never from a request).
create or replace function private.ai_source_args(p_source text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a record; v jsonb; out jsonb := '{}'::jsonb;
begin
  for a in select key, value from jsonb_each((select args from public.ai_data_sources where source = p_source)) loop
    v := null;
    if a.value ? 'default_sql' then execute format('select to_jsonb((%s))', a.value->>'default_sql') into v; end if;
    out := out || jsonb_build_object(a.key, jsonb_strip_nulls(jsonb_build_object(
      'type', a.value->>'type', 'describe', a.value->>'describe',
      'required', coalesce((a.value->>'required')::boolean, false), 'default', v)));
  end loop;
  return out;
end;
$$;
revoke all on function private.ai_source_args(text) from public, anon, authenticated;

create or replace function public.ai_data_source_spec(p_source text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('source', s.source, 'kind', s.kind, 'max_rows', s.max_rows, 'default_order', s.default_order,
           'columns', private.ai_source_columns(s.source), 'args', private.ai_source_args(s.source),
           'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', p.path, 'label', p.title)), '[]'::jsonb)
                       from public.ai_site_pages p where s.source = any (p.sources)))
    from public.ai_data_sources s where s.source = p_source;
$$;
revoke all on function public.ai_data_source_spec(text) from public, anon, authenticated;
grant execute on function public.ai_data_source_spec(text) to service_role;

-- find_site_pages: as before, plus each source's kind and arguments.
create or replace function public.ai_tool_find_site_pages(args jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  q text := lower(coalesce(args->>'query', ''));
  sec text := nullif(args->>'section', '');
  words text[];
begin
  words := array(select w from unnest(regexp_split_to_array(regexp_replace(q, '[^a-z0-9 ]+', ' ', 'g'), '\s+')) w
                  where length(w) >= 3 and w not in ('the','and','for','who','what','which','how','are','was','did','does','with','this','that','from','best','most','fpl'));
  return jsonb_build_object('pages', coalesce((
    select jsonb_agg(x.page order by x.score desc) from (
      select jsonb_build_object('path', p.path, 'title', p.title, 'section', p.section, 'answers', p.answers, 'notes', p.notes,
               'sources', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('source', s.source, 'kind', s.kind,
                                  'describe', s.describe, 'notes', s.notes, 'default_order', s.default_order, 'max_rows', s.max_rows,
                                  'args', case when s.kind = 'rpc' then private.ai_source_args(s.source) end,
                                  'columns', private.ai_source_columns(s.source)))), '[]'::jsonb)
                             from public.ai_data_sources s where s.source = any (p.sources))) page,
             (select coalesce(sum(case when lower(p.title) like '%' || w || '%' then 3 else 0 end
                                + case when lower(coalesce(p.keywords, '')) like '%' || w || '%' then 2 else 0 end
                                + case when lower(p.answers) like '%' || w || '%' then 1 else 0 end), 0)
                from unnest(words) w)
             + case when sec is not null and p.section ilike sec then 3 else 0 end as score
        from public.ai_site_pages p
       where sec is null or p.section ilike sec
       order by 2 desc
       limit least(greatest(coalesce((args->>'limit')::int, 3), 1), 4)) x
     where x.score > 0), '[]'::jsonb),
   'sections', (select jsonb_agg(distinct section) from public.ai_site_pages),
   'note', 'Read a source with get_site_data (for a function source, pass args; defaults are filled in). Use the notes for codes and units; answer only from what it returns.');
end;
$$;
revoke all on function public.ai_tool_find_site_pages(jsonb) from public, anon, authenticated;
grant execute on function public.ai_tool_find_site_pages(jsonb) to service_role;

-- ---------------------------------------------------------------- FPL sources
insert into public.ai_data_sources (source, kind, describe, notes, exclude, default_order, max_rows, args) values
('get_injury_report', 'rpc', 'Every injured, doubtful or suspended FPL player: status, chance of playing next round, FPL news, expected return date and how many fixtures the absence costs; price, ownership and points.',
  'status: i injured, d doubtful, s suspended, u unavailable, n not in squad. chance_next_round is FPL''s percentage.', '{}', 'ownership desc', 40,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_price_change_risk', 'rpc', 'FPL''s own price-change predictor for tonight: each player''s transfer pressure, direction (rise or fall), progress towards the change and likelihood.',
  'progress is 0-100+ (100 = change due); likelihood is a percentage. Not FixtureShark''s model: FPL transfer data.', '{}', 'progress desc', 40,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_price_changes_recent', 'rpc', 'FPL price changes that happened on recent nights: price before and after.', null, '{}', 'night desc', 40,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}, "p_nights": {"type": "integer", "describe": "How many recent nights, default 7", "default_sql": "7"}}'),
('get_price_predictor_record', 'rpc', 'How well the price predictor did over recent nights: expected rises and falls against what happened.', null, '{}', null, 10,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}, "p_days": {"type": "integer", "describe": "Days back, default 30", "default_sql": "30"}}'),
('get_set_piece_takers', 'rpc', 'Each club''s penalty, free-kick and corner takers in order (rank 1 = first choice), with confidence.',
  'set_piece_type: penalty, direct_free_kick, indirect_free_kick, corner (check the values returned).', '{}', 'team_name', 60,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_set_piece_index', 'rpc', 'A ranking of players by set-piece duties across types (index_score: higher = more duties).', null, '{}', 'index_score desc', 30,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_team_of_the_week', 'rpc', 'The highest-scoring legal FPL XI of a finished gameweek, with each player''s points, minutes, goals, assists, clean sheets and bonus.', null, '{}', 'points desc', 15,
  '{"p_event_id": {"type": "integer", "describe": "Gameweek; default the latest finished one", "default_sql": "(select max(fpl_event_id) from public.fpl_gameweeks where finished and season_id = public.fpl_current_season_id())"}, "p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_totw_vs_model', 'rpc', 'For a finished gameweek: the team of the week''s points against what the model''s top-rated XI actually scored, and how many players overlapped.', null, '{}', null, 5,
  '{"p_event_id": {"type": "integer", "describe": "Gameweek; default the latest finished one", "default_sql": "(select max(fpl_event_id) from public.fpl_gameweeks where finished and season_id = public.fpl_current_season_id())"}, "p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_model_xi_history', 'rpc', 'Week by week this season: points of the best possible XI, what the model''s XI actually scored and was projected to score, and the overlap.', null, '{}', 'fpl_event_id desc', 40,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}, "p_league_id": {"type": "bigint", "describe": "League; 1 = Premier League", "default_sql": "1"}}'),
('get_actual_value_table', 'rpc', 'Value for money this season: each player''s points per £1m of price, with points, minutes, goals, assists, clean sheets, bonus and ownership.', 'Sort by points_per_million desc for best value; filter position_label (GKP, DEF, MID, FWD) or minutes.', '{}', 'points_per_million desc', 40,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}'),
('get_gameweek_digest', 'rpc', 'The gameweek''s news: price moves, injury and status changes, and big ownership swings, with old and new values.', 'change_type says what kind of change it is.', '{}', 'event_date desc', 50,
  '{"p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}, "p_gameweek": {"type": "integer", "describe": "Gameweek; default the next one", "default_sql": "(select fpl_event_id from public.fpl_gameweeks where is_next and season_id = public.fpl_current_season_id())"}}'),
('get_fpl_minutes_teams', 'rpc', 'The Premier League clubs with their team_id, for get_fpl_minutes_outlook.', null, '{}', 'team_name', 25, '{}'),
('get_fpl_minutes_outlook', 'rpc', 'One club''s players over the next gameweeks: start probability, expected minutes, availability, FPL status and news, tactical role, by gameweek. This is also the predicted line-up: the highest start probabilities by position.',
  'Needs p_team_id from get_fpl_minutes_teams. start_probability is 0-1 (FixtureShark model).', '{}', 'start_probability desc', 60,
  '{"p_team_id": {"type": "bigint", "describe": "Club team_id from get_fpl_minutes_teams", "required": true}}'),
('fpl_gameweek_reports_latest', 'table', 'FixtureShark''s gameweek log: a preview before each gameweek and a reflection after, with title and summary.', 'kind preview or reflection; fpl_event_id = gameweek; season_id 13 = 2026/27.', '{payload,reddit_md,x_thread}', 'published_at desc', 6, '{}'),
('fpl_hindsight_optimal_squad', 'table', 'The best possible FPL squad with hindsight over the season so far (result holds the squad and points), and how close the model got.', 'season_id 13 = 2026/27; the latest computed_at is current.', '{}', 'computed_at desc', 2, '{}'),
('season_best_xi', 'table', 'The set-and-forget XI: the best XI you could have picked at the start of a past season and never changed.', 'season_id 12 = 2025/26, 11 = 2024/25, 10 = 2023/24, 9 = 2022/23. start_cost in tenths of £1m (55 = £5.5m). element_type 1 GK, 2 DEF, 3 MID, 4 FWD.', '{}', 'total_points desc', 15, '{}'),
('fpl_scoring_rules', 'table', 'The official FPL scoring rules by position: points for appearances, goals, assists, clean sheets, defensive contributions, saves, cards, bonus.', 'season_id 13 = 2026/27. player_position null = every position.', '{}', 'rule_code', 40, '{}'),
('fpl_players', 'table', 'Every FPL player this season and past seasons: price (now_cost in tenths of £1m), ownership (selected_by_percent), points, minutes, goals, assists, xG, status and news.',
  'season_id 13 = 2026/27. Sort by selected_by_percent desc for the most-owned. element_type 1 GK, 2 DEF, 3 MID, 4 FWD. fpl_code identifies a player across seasons (for get_player_career).', '{source_payload}', 'total_points desc', 40, '{}'),
('get_player_career', 'rpc', 'One FPL player''s record season by season: team, position, start and end price, points, minutes, goals, assists, clean sheets, bonus and points per £1m.', 'Needs p_fpl_code (fpl_players.fpl_code).', '{}', 'season_id desc', 15,
  '{"p_fpl_code": {"type": "bigint", "describe": "The player''s fpl_code from fpl_players", "required": true}}'),
('get_player_season_gameweeks', 'rpc', 'One FPL player''s gameweek-by-gameweek points in a season: opponent, minutes, goals, assists, clean sheets, bonus.', 'Needs p_fpl_code (fpl_players.fpl_code).', '{}', 'gameweek desc', 40,
  '{"p_fpl_code": {"type": "bigint", "describe": "The player''s fpl_code from fpl_players", "required": true}, "p_season_id": {"type": "bigint", "describe": "FPL season; default the current one", "default_sql": "public.fpl_current_season_id()"}}')
on conflict (source) do update set kind = excluded.kind, describe = excluded.describe, notes = excluded.notes, exclude = excluded.exclude,
  default_order = excluded.default_order, max_rows = excluded.max_rows, args = excluded.args, updated_at = now();

insert into public.ai_site_pages (path, title, section, answers, notes, keywords, sources) values
('/fpl/injuries', 'FPL Injuries', 'FPL', 'Who''s injured, doubtful or suspended, when they''re expected back and how many fixtures each absence costs.', null, 'injury injured doubtful suspended out fit return news flag', '{get_injury_report}'),
('/fpl/price-risk', 'FPL Price Changes', 'FPL', 'Who FPL''s own predictor expects to rise or fall in price tonight, recent price changes and how accurate the predictor has been.', null, 'price rise fall change tonight value predictor', '{get_price_change_risk,get_price_changes_recent,get_price_predictor_record}'),
('/fpl/set-pieces', 'FPL Set-Piece Takers', 'FPL', 'Penalty, free-kick and corner takers for every club, ranked.', null, 'penalty penalties pens free kick corner set piece taker', '{get_set_piece_takers,get_set_piece_index}'),
('/fpl/team-of-the-week', 'FPL Team of the Week', 'FPL', 'The best XI of each finished gameweek, who scored, and how the model''s XI did.', null, 'team of the week totw best xi gameweek dream team last week', '{get_team_of_the_week,get_totw_vs_model}'),
('/fpl/model-xi', 'FPL Model XI Accuracy', 'FPL', 'How the eleven the model rated highest actually scored, week by week, against the best possible XI.', null, 'model accuracy how good projections xi record', '{get_model_xi_history}'),
('/fpl/value', 'FPL Value for Money', 'FPL', 'Who has returned the most points for their price this season.', null, 'value money points per million cheap bargain budget', '{get_actual_value_table}'),
('/fpl/in-the-papers', 'FPL Gameweek News', 'FPL', 'The gameweek''s price moves, injuries and ownership swings.', null, 'news gameweek changes ownership swings transfers', '{get_gameweek_digest}'),
('/fpl/minutes', 'FPL Minutes Outlook', 'FPL', 'Who plays over the next gameweeks: each club''s players by start probability and expected minutes, and who loses their place as injured players return.', null, 'minutes rotation start probability nailed playing time', '{get_fpl_minutes_teams,get_fpl_minutes_outlook}'),
('/fpl/line-ups', 'FPL Starting Lineups', 'FPL', 'The XI FixtureShark''s model expects each club to start, by role and depth.', 'Predicted line-ups come from the model''s start probabilities (get_fpl_minutes_outlook): the most likely starters by position. Confirmed line-ups are only known at kick-off.', 'predicted lineup line-up starting eleven xi who starts team news', '{get_fpl_minutes_teams,get_fpl_minutes_outlook}'),
('/fpl/gameweek', 'FPL Gameweek Log', 'FPL', 'FixtureShark''s preview before each gameweek and reflection after it.', null, 'preview reflection gameweek review report log', '{fpl_gameweek_reports_latest}'),
('/fpl/optimal-squad-so-far', 'FPL Squad of the Season', 'FPL', 'The best possible squad with hindsight this season, and how close the model got.', null, 'squad of the season hindsight best squad so far', '{fpl_hindsight_optimal_squad}'),
('/fpl/season-xi', 'FPL Set-and-Forget XI', 'FPL', 'The best XI of a past season you could have picked in August and never touched.', null, 'set and forget season xi best team last season', '{season_best_xi}'),
('/fpl/scoring-rules', 'FPL Scoring Rules', 'FPL', 'Exactly how every FPL point is earned, by position.', null, 'scoring rules points how many points goal assist clean sheet bonus defensive contribution', '{fpl_scoring_rules}'),
('/fpl/most-owned', 'FPL Most-Owned Squad', 'FPL', 'The template: the most-owned players, the legal 15 they make, its XI and weak spots.', 'The page builds the legal 15 from the most-owned players; Ask can list the most-owned players by position from fpl_players (selected_by_percent).', 'most owned template ownership popular effective ownership', '{fpl_players}'),
('/fpl/player-scout', 'FPL Player Scout', 'FPL', 'Any player''s season-by-season FPL record and gameweek-by-gameweek points.', null, 'player history career seasons record gameweek points form', '{fpl_players,get_player_career,get_player_season_gameweeks}'),
('/fpl/live', 'FPL Live', 'FPL', 'A manager''s gameweek score as it happens: live bonus, auto-subs and points still to come.', 'Live scores need the visitor''s FPL team ID: use get_fpl_team for their squad, and link this page for the live view.', 'live score this gameweek bonus auto subs', '{}')
on conflict (path) do update set title = excluded.title, section = excluded.section, answers = excluded.answers,
  notes = excluded.notes, keywords = excluded.keywords, sources = excluded.sources, updated_at = now();

insert into public.ai_benchmark_questions (question_id, category, question, difficulty, expected_behaviour, expected_objects, ground_truth_sql, notes, volatility) values
('P27', 'P. Site pages', 'Which FPL players are injured right now and when are they back?', 1, 'answer', '{get_injury_report}', null, 'page:/fpl/injuries', 'live'),
('P28', 'P. Site pages', 'Who is likely to rise in price tonight?', 1, 'answer', '{get_price_change_risk}', null, 'page:/fpl/price-risk', 'live'),
('P29', 'P. Site pages', 'Who takes penalties for Chelsea?', 1, 'answer', '{get_set_piece_takers}', null, 'page:/fpl/set-pieces', 'live'),
('P30', 'P. Site pages', 'Who was in the FPL team of the week last gameweek?', 1, 'answer', '{get_team_of_the_week}', null, 'page:/fpl/team-of-the-week', 'live'),
('P31', 'P. Site pages', 'How accurate has the model''s XI been this season?', 2, 'answer', '{get_model_xi_history}', null, 'page:/fpl/model-xi', 'live'),
('P32', 'P. Site pages', 'Which midfielders have been the best value for money this season?', 1, 'answer', '{get_actual_value_table}', null, 'page:/fpl/value', 'live'),
('P33', 'P. Site pages', 'What are the big FPL price and injury changes this gameweek?', 2, 'answer', '{get_gameweek_digest}', null, 'page:/fpl/in-the-papers', 'live'),
('P34', 'P. Site pages', 'How many minutes will Arsenal''s players get next gameweek?', 2, 'answer', '{get_fpl_minutes_outlook}', null, 'page:/fpl/minutes', 'live'),
('P35', 'P. Site pages', 'What is Liverpool''s predicted line-up for the next game?', 2, 'answer', '{get_fpl_minutes_outlook}', null, 'page:/fpl/line-ups', 'live'),
('P36', 'P. Site pages', 'What did FixtureShark''s latest gameweek preview say?', 1, 'answer', '{fpl_gameweek_reports_latest}', null, 'page:/fpl/gameweek', 'live'),
('P37', 'P. Site pages', 'What is the best possible FPL squad so far this season?', 2, 'answer', '{fpl_hindsight_optimal_squad}', null, 'page:/fpl/optimal-squad-so-far', 'live'),
('P38', 'P. Site pages', 'What was the best set-and-forget XI in 2025/26?', 1, 'answer', '{season_best_xi}', $q$select web_name, total_points from public.season_best_xi where season_id = 12 order by total_points desc$q$, 'page:/fpl/season-xi', 'stable'),
('P39', 'P. Site pages', 'How many points does a defender get for a clean sheet?', 1, 'answer', '{fpl_scoring_rules}', $q$select points from public.fpl_scoring_rules where season_id = public.fpl_current_season_id() and rule_code = 'clean_sheet' and player_position = 'DEF'$q$, 'page:/fpl/scoring-rules', 'stable'),
('P40', 'P. Site pages', 'Who are the most owned FPL players?', 1, 'answer', '{fpl_players}', null, 'page:/fpl/most-owned', 'live'),
('P41', 'P. Site pages', 'How many FPL points did Mohamed Salah score in each of the last few seasons?', 2, 'answer', '{get_player_career}', null, 'page:/fpl/player-scout', 'stable'),
('P42', 'P. Site pages', 'How is my FPL team doing live this gameweek?', 1, 'answer_with_caveat', '{}', null, 'page:/fpl/live', 'live'),
('P43', 'P. Site pages', 'Is Saliba nailed on to start next gameweek?', 2, 'answer', '{get_fpl_minutes_outlook}', null, 'page:/fpl/minutes', 'live')
on conflict (question_id) do nothing;

-- Prompt ask_public_v6: v5 plus the FPL pages (ai_tools_v7). Public Ask
-- switches to it after the coverage run on P27-P43.
insert into public.ai_prompt_versions (prompt_id, body, notes)
select 'ask_public_v6',
  replace(body,
    '(and section when clear: NFL, Tennis, International)',
    '(and section when clear: FPL, NFL, Tennis, International)')
  || E'\n- FPL questions the FPL tools above don''t cover go through find_site_pages with section FPL: injuries and return dates, price rises and falls, penalty and set-piece takers, team of the week, value for money, minutes and rotation, predicted line-ups (the most likely starters by position from start probabilities; say confirmed line-ups only come at kick-off), gameweek news, FixtureShark''s previews and reviews, scoring rules, most-owned players, a player''s past seasons. For a function source pass its args; a club''s team_id comes from get_fpl_minutes_teams and a player''s fpl_code from fpl_players.',
  'ask_public_v5 plus the FPL pages through find_site_pages / get_site_data function sources (Chris, 2 Dec 2026: "Fpl is the most important ask section").'
from public.ai_prompt_versions where prompt_id = 'ask_public_v5'
on conflict (prompt_id) do nothing;
