-- ============================================================================
-- Ask the Shark answers from every page (Chris, 2 Dec 2026: "Everything that
-- is available as content on the site has to be available as answerable on
-- the site"). Plan: project doc claude/ask-covers-the-whole-site-plan-2026-12-02.md.
--
-- public.ai_data_sources: each public table or view a page reads, with what
--   it holds and notes on its key columns (codes, units, how to get the
--   latest). Columns are read live from the catalogue, so they never drift;
--   `exclude` hides columns Ask must not use (bookmaker odds: no tips).
-- public.ai_site_pages: each page: path, title, what it answers, notes for
--   content that isn't in a table (TV rights, scoring rules), and the data
--   sources behind it.
-- public.ai_tool_find_site_pages(args): the pages that best match a question
--   (keywords in English), each with its sources and their columns. Ask then
--   reads a source with get_site_data, which ai-lab-run runs with the public
--   (anon) key, so Ask only ever sees what a visitor of the page sees.
-- public.ai_data_source_spec(source): what ai-lab-run checks a read against.
--
-- This first batch: NFL, tennis and international (men's). Football and FPL
-- pages follow. Service role only; nothing here is public. Safe to re-run.
-- ============================================================================

create table if not exists public.ai_data_sources (
  source text primary key,
  describe text not null,
  notes text,
  exclude text[] not null default '{}',
  default_order text,
  max_rows int not null default 40,
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_site_pages (
  path text primary key,
  title text not null,
  section text not null,
  answers text not null,
  notes text,
  keywords text,
  sources text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.ai_data_sources enable row level security;
alter table public.ai_site_pages enable row level security;
revoke all on public.ai_data_sources, public.ai_site_pages from anon, authenticated;

insert into public.ai_data_sources (source, describe, notes, exclude, default_order, max_rows) values
-- NFL
('nfl_teams', 'The 32 NFL teams: code, name, conference and division.', 'franchise is the team code (KC, BUF, PHI ...); slug is used in page links (/nfl/teams/<slug>).', '{}', 'name', 40),
('nfl_games', 'Every NFL game since 2002, past and scheduled: date, UK-comparable kick-off (kickoff_at is UTC), teams, score, stadium, starting QBs, and the betting line (spread_line, total_line: market context only).', 'season = the year the season started (2026 = 2026/27). game_type REG, WC, DIV, CON, SB. week 1-18 for REG. home_score null = not played yet. Filter home_franchise or away_franchise with the team code.', '{}', 'kickoff_at desc', 40),
('nfl_game_model', 'FixtureShark''s model for each NFL game: chance the home team wins (p_home), predicted margin (home minus away) and the market''s implied chance.', 'game_id is <season>_<week 2 digits>_<away code>_<home code>, e.g. 2026_13_KC_BUF; filter game_id with ilike, e.g. 2026_13_%. Model figures are not betting advice.', '{}', 'game_id desc', 40),
('nfl_standings', 'NFL standings by season: won, lost, tied, win percentage, points for and against, home/away/division/conference records, division rank, play-off result.', 'season = year the season started. franchise = team code. conference AFC or NFC; division East, North, South or West (AFC East = conference AFC and division East). season_complete false = season in progress.', '{}', 'win_pct desc', 40),
('nfl_team_seasons', 'NFL team season totals: points, plays, passing and rushing yards and touchdowns, sacks, giveaways, takeaways, penalties, offence EPA, defence/special teams fantasy points.', 'season = year the season started; franchise = team code. opp_* = allowed to opponents.', '{}', 'season desc', 40),
('nfl_season_summary', 'One row per NFL season since 2002: games, points per game, home win share, one-score games, overtime games, ties, how often the favourite won.', null, '{}', 'season desc', 30),
('nfl_players', 'NFL players: position, team, age (birth_date), height, weight, college, draft year/round/pick, experience, status.', 'team = team code. slug for /nfl/players/<slug>.', '{}', 'name', 30),
('nfl_player_seasons', 'NFL player season stats and fantasy points (standard, half-PPR, PPR totals and per game, last-3-games form, consistency sd_ppr, best game).', 'season = year the season started. position QB, RB, WR, TE, K. Sort by pts_ppr desc for the top scorers.', '{}', 'pts_ppr desc', 40),
('nfl_player_weeks', 'NFL player game-by-game stats and fantasy points: opponent, score, passing, rushing, receiving, target share, kicking.', 'season, week; season_type REG or POST.', '{}', 'kickoff_at desc', 40),
('nfl_projections', 'FixtureShark''s projected fantasy points for each player''s next game (PPR, half-PPR, standard), with the low-high range, matchup, team implied points and injury/practice status.', 'Sort by proj_ppr desc for the top projections; filter position (QB, RB, WR, TE, K) and team.', '{}', 'proj_ppr desc', 40),
('nfl_player_snaps', 'NFL snap counts by game: offence, defence and special-teams snaps and share for each player.', 'offense_pct is 0-1.', '{}', 'season desc', 40),
('nfl_depth_latest', 'The latest NFL depth charts: each team''s players by position and depth (1 = starter).', 'team = team code.', '{}', 'team', 60),
('nfl_points_allowed', 'Fantasy points each NFL defence allows per game to each position (standard, half-PPR, PPR) and its rank (ppr_rank 1 = most allowed, the easiest matchup).', 'defence = team code; position QB, RB, WR, TE.', '{}', 'ppr_rank', 40),
-- Tennis
('tennis_players', 'ATP and WTA players: career wins and losses, titles, finals, country, hand, birth date, best and latest ranking.', 'tour ATP or WTA. Filter name with ilike, e.g. %Sinner%.', '{}', 'titles desc', 30),
('tennis_matches', 'ATP and WTA match results since 2000: tournament, surface, round, winner and loser with rankings, set scores, retirements.', 'Filter winner or loser with ilike. surface Hard, Clay, Grass, Carpet. level: Grand Slam, Masters 1000 ... round F = final. Bookmaker odds are not available to Ask.', '{ps_w,ps_l,avg_w,avg_l,max_w,max_l,b365_w,b365_l,bfe_w,bfe_l}', 'match_date desc', 40),
('tennis_editions', 'Each year of each tennis tournament: dates, surface, level, champion and runner-up.', 'Filter name with ilike; year.', '{}', 'start_date desc', 40),
('tennis_events', 'Tennis tournaments: city, country, level, surface, first and last year held, editions.', null, '{}', 'level_rank', 40),
('tennis_calendar', 'Coming tennis tournaments with usual dates, surface, last winner and the UK TV channel (and whether free to air).', null, '{}', 'usual_start', 40),
('tennis_ratings', 'FixtureShark''s tennis ratings by surface (Elo-style; higher is stronger), used to make the head-to-head favourite.', 'surface all, hard, clay, grass. The exact win chance for a pairing is on /tennis/head-to-head.', '{}', 'rating desc', 30),
('tennis_model_record', 'How often FixtureShark''s tennis model picked the winner each year, against the bookmakers'' favourite.', null, '{}', 'year desc', 30),
-- International (men)
('intl_team_summary', 'Every men''s national team: record since 1872, goals, Elo rating and rank, peak rating, World Cup, Euro and Nations League titles.', 'team is the English name (England, Brazil ...). elo_rank 1 = best.', '{}', 'elo_rank', 40),
('intl_matches', 'Every men''s international since 1872: date, teams, score (and at 90 minutes), extra time, shoot-out winner, competition, stage, venue.', 'Filter home_team / away_team by name. competition e.g. FIFA World Cup, UEFA Euro, Friendly.', '{}', 'match_date desc', 40),
('intl_fixtures', 'Coming men''s internationals with FixtureShark''s chances (p_home, p_draw, p_away), expected goals and likeliest scores.', 'kickoff_utc is UTC. Model figures, not betting advice.', '{}', 'kickoff_utc', 40),
('intl_pair_records', 'Head-to-head records between two men''s national teams.', 'team_a / team_b by name, alphabetical order not guaranteed: check both ways.', '{}', 'played desc', 20),
('intl_edition_summary', 'Each men''s tournament (World Cup, Euro, Copa America, AFCON, Asian Cup, Gold Cup, Nations League) by year: hosts, teams, goals, winner, runner-up.', null, '{}', 'season_start desc', 40),
('intl_group_odds', 'Simulated finishing chances in current tournament and qualifying groups: points, expected points, chance of each position.', 'p_pos[1] = chance of finishing first.', '{}', 'exp_points desc', 40),
('intl_goals', 'Goalscorers in men''s internationals: scorer, minute, penalty, own goal.', 'Join to intl_matches by match_key.', '{}', 'match_key desc', 40),
('intl_squad_players', 'Current men''s national squads: players, positions, caps, goals, clubs and club strength.', 'team by name.', '{}', 'seq', 40),
('intl_club_callups', 'Which clubs supply the most men''s internationals, and to which nations.', 'club ''Free agent'' means players without a club: leave it out when ranking clubs.', '{}', 'players desc', 30),
('intl_league_exports', 'Which leagues supply the most men''s internationals, and how many are foreign.', null, '{}', 'players desc', 30),
('intl_squad_club_strength', 'For each nation: how many squad players play at home or abroad and the average strength of their clubs.', null, '{}', 'avg_club_elo desc', 40),
('intl_team_year_elo', 'Each men''s national team''s rating and world rank at the end of each year since 1872.', 'rank 1 = world number one that year.', '{}', 'year desc', 40),
('intl_upsets', 'The biggest upsets in men''s international history (lowest pre-match expectation that still won).', null, '{}', 'expectation', 30),
('intl_team_competition_totals', 'Each men''s national team''s record in each competition.', null, '{}', 'played desc', 40)
on conflict (source) do update set describe = excluded.describe, notes = excluded.notes, exclude = excluded.exclude,
  default_order = excluded.default_order, max_rows = excluded.max_rows, updated_at = now();

insert into public.ai_site_pages (path, title, section, answers, notes, keywords, sources) values
('/nfl/fixtures', 'NFL Fixtures & Results', 'NFL', 'Every NFL game week by week with UK kick-off times, results and the betting line; FixtureShark''s chance for each game.', null, 'schedule games week score result kick-off', '{nfl_games,nfl_game_model,nfl_teams}'),
('/nfl/tv-guide', 'NFL TV Guide', 'NFL', 'How, when and where to watch NFL games in the UK.',
  'UK rights 2026/27 (checked 23 Oct 2026): DAZN NFL Game Pass shows every game live (subscription) except two Sunday games a week, one in each of the 18:00 and 21:25 UK windows, blacked out until 24 hours later (DAZN names them by Wednesday). Sky Sports NFL (also on NOW) has the prime-time games (Thursday, Sunday and Monday nights, after 23:00 UK), every London and European game, the play-offs and the Super Bowl, and picks further Sunday games each week. Channel 5 (free) has two Sunday games a week (18:00 on 5ACTION, 21:25 on 5), all three London games, one play-off game a week and the Super Bowl, also on My5.',
  'watch tv channel sky dazn channel 5 stream', '{nfl_games}'),
('/nfl/table', 'NFL League Table', 'NFL', 'This season''s NFL standings by division, conference or across the league.', null, 'standings table division conference record playoff', '{nfl_standings}'),
('/nfl/teams', 'NFL Your Team', 'NFL', 'One NFL team: this season, every season since 2002, schedule, results and its story.', null, 'team franchise history record', '{nfl_teams,nfl_standings,nfl_games,nfl_team_seasons}'),
('/nfl/pick-my-team', 'Pick My NFL Team', 'NFL', 'Four questions to find an NFL team to support, matched on real data (success, style, travel, history).', 'Interactive quiz: link the visitor to it rather than choosing for them.', 'which team should I support choose follow', '{nfl_teams,nfl_standings}'),
('/nfl/road-trips', 'NFL Road Trips', 'NFL', 'How far each NFL team travels this season and its late UK kick-offs.', 'Travel distances are computed on the page from stadium locations; give the page link for distances.', 'travel distance miles road', '{nfl_games}'),
('/nfl/seasons', 'NFL Past seasons', 'NFL', 'Every NFL season since 2002: champions, standings, upsets, streaks and records.', null, 'super bowl champion history season record', '{nfl_season_summary,nfl_standings,nfl_games}'),
('/nfl/players', 'NFL Player Scout', 'NFL', 'Every QB, RB, WR, TE and kicker: fantasy points, usage, form and consistency, season by season and game by game.', null, 'player stats fantasy points ppr top scorers yards touchdowns quarterback running back receiver tight end kicker', '{nfl_player_seasons,nfl_player_weeks,nfl_players}'),
('/nfl/scoring-rules', 'NFL Scoring Rules', 'NFL', 'How standard, half-PPR and PPR fantasy points are earned.',
  'Reception 0 (standard), 0.5 (half-PPR), 1 (PPR). Passing yard 0.04 (1 per 25). Passing touchdown 4. Interception thrown -2. Rushing or receiving yard 0.1 (1 per 10). Rushing, receiving or return touchdown 6. Two-point conversion 2. Fumble lost -2. Kickers: field goal 0-39 yards 3, 40-49 yards 4, 50+ yards 5, missed field goal -1, extra point 1, missed extra point -1.',
  'scoring points ppr half standard rules', '{}'),
('/nfl/player-projections', 'NFL Player Projections', 'NFL', 'Every player''s projected fantasy points for his next game, with the range, matchup and injury news.', null, 'projection projected ppr start sit who to start fantasy this week quarterback running back receiver', '{nfl_projections}'),
('/nfl/match-projections', 'NFL Match Projections', 'NFL', 'Each NFL game as a fantasy match-up: the teams'' inputs and key players side by side, and the model''s chances.', null, 'game projection matchup preview', '{nfl_projections,nfl_game_model,nfl_games}'),
('/nfl/snap-outlook', 'NFL Snap Outlook', 'NFL', 'Who plays and how much: snap share game by game, the depth chart and the injury report.', null, 'snaps snap share depth chart starter injury', '{nfl_player_snaps,nfl_depth_latest,nfl_projections}'),
('/nfl/fixture-heat-map', 'NFL Fixture Heat Map', 'NFL', 'Which defences give up the most fantasy points to each position, and who faces them next.', null, 'matchup defence points allowed easy schedule', '{nfl_points_allowed,nfl_games}'),
('/tennis/results', 'Tennis Fixtures & Results', 'Tennis', 'Tennis matches day by day with rankings, the upsets, and the tournaments coming up.', null, 'result score match won lost', '{tennis_matches,tennis_calendar}'),
('/tennis/tv-guide', 'Tennis TV Guide', 'Tennis', 'Which tennis tournaments are on this week and next, and the UK channel for each.', null, 'watch tv channel stream', '{tennis_calendar}'),
('/tennis/tournaments', 'Tennis Tournaments', 'Tennis', 'Every tournament''s champions and records, and each year''s draw with the road to the final.', null, 'tournament champion winner final draw', '{tennis_events,tennis_editions,tennis_matches}'),
('/tennis/grand-slams', 'Grand Slams', 'Tennis', 'The four majors: the next Slam and its channel, champions by year and most Slam titles.', null, 'grand slam wimbledon us open french open roland garros australian open major champion won', '{tennis_editions,tennis_calendar}'),
('/tennis/players', 'Tennis Your Player', 'Tennis', 'Any player''s record by season, surface and level, their titles and best wins.', null, 'player record titles ranking', '{tennis_players,tennis_matches,tennis_editions}'),
('/tennis/seasons', 'Tennis Past seasons', 'Tennis', 'Grand Slam champions, title leaders and the title race for every season.', null, 'season year titles champions', '{tennis_editions,tennis_matches}'),
('/tennis/head-to-head', 'Tennis Head to Heads', 'Tennis', 'Any two players: their record against each other and who FixtureShark''s model makes favourite on each surface.', 'For the exact model win chance link the page; ratings in tennis_ratings show who is stronger on each surface.', 'head to head h2h versus vs favourite', '{tennis_matches,tennis_ratings,tennis_model_record}'),
('/international/fixtures', 'International Fixtures & Results', 'International', 'Every men''s international day by day: results, upsets, and each coming game''s chances and likeliest score.', null, 'international england scotland wales national team next game chances fixture result score world cup qualifier nations league friendly', '{intl_fixtures,intl_matches,intl_goals}'),
('/international/tv-guide', 'International TV Guide', 'International', 'Coming men''s internationals and how to watch them live in the UK.',
  'UK rights (checked 7 Oct 2026): ITV shows every England men''s game live and free (ITV1 or ITV4, STV in Scotland, ITVX). The BBC shows Scotland, Wales and Northern Ireland games live and free, home and away (to 2028). Other UEFA qualifiers and Nations League games are on Prime Video pay-per-view.',
  'watch tv channel itv bbc england scotland wales', '{intl_fixtures}'),
('/international/tournaments', 'International Tournaments', 'International', 'Every World Cup, Euro, Copa America, AFCON, Asian Cup, Gold Cup and Nations League: groups, brackets and the race for titles.', null, 'world cup euro copa america afcon tournament winner group qualifying', '{intl_edition_summary,intl_group_odds,intl_matches}'),
('/international/teams', 'International Your Team', 'International', 'Any nation''s current squad, record, rating, tournament history and head-to-heads.', null, 'national team squad caps record rating head to head', '{intl_team_summary,intl_squad_players,intl_pair_records,intl_team_competition_totals}'),
('/international/clubs', 'International Club Call-ups', 'International', 'Which clubs and leagues supply the most internationals, how many of each squad play abroad, and how strong their clubs are.', null, 'club call-ups league players abroad', '{intl_club_callups,intl_league_exports,intl_squad_club_strength}'),
('/international/history', 'International Through Time', 'International', 'The world''s top ten year by year since 1872, every world number one, and the biggest tournament upsets.', null, 'history best team ever world number one upset ranking', '{intl_team_year_elo,intl_upsets}')
on conflict (path) do update set title = excluded.title, section = excluded.section, answers = excluded.answers,
  notes = excluded.notes, keywords = excluded.keywords, sources = excluded.sources, updated_at = now();

-- A source's columns, live from the catalogue, minus the excluded ones.
create or replace function private.ai_source_columns(p_source text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) order by a.attnum), '[]'::jsonb)
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join public.ai_data_sources s on s.source = c.relname
   where c.relname = p_source and a.attnum > 0 and not a.attisdropped and not (a.attname = any (s.exclude));
$$;
revoke all on function private.ai_source_columns(text) from public, anon, authenticated;

-- For ai-lab-run: the spec a get_site_data read is checked against.
create or replace function public.ai_data_source_spec(p_source text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('source', s.source, 'max_rows', s.max_rows, 'default_order', s.default_order,
           'columns', private.ai_source_columns(s.source),
           'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', p.path, 'label', p.title)), '[]'::jsonb)
                       from public.ai_site_pages p where s.source = any (p.sources)))
    from public.ai_data_sources s where s.source = p_source;
$$;
revoke all on function public.ai_data_source_spec(text) from public, anon, authenticated;
grant execute on function public.ai_data_source_spec(text) to service_role;

-- find_site_pages: the best few pages for a question, with their sources.
create or replace function public.ai_tool_find_site_pages(args jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  q text := lower(coalesce(args->>'query', ''));
  sec text := nullif(args->>'section', '');
  words text[];
begin
  words := array(select w from unnest(regexp_split_to_array(regexp_replace(q, '[^a-z0-9 ]+', ' ', 'g'), '\s+')) w
                  where length(w) >= 3 and w not in ('the','and','for','who','what','which','how','are','was','did','does','with','this','that','from','best','most'));
  return jsonb_build_object('pages', coalesce((
    select jsonb_agg(x.page order by x.score desc) from (
      select jsonb_build_object('path', p.path, 'title', p.title, 'section', p.section, 'answers', p.answers, 'notes', p.notes,
               'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s.source, 'describe', s.describe, 'notes', s.notes,
                                  'default_order', s.default_order, 'max_rows', s.max_rows, 'columns', private.ai_source_columns(s.source))), '[]'::jsonb)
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
   'note', 'Read a source with get_site_data. Use the notes for codes and units; answer only from what it returns.');
end;
$$;
revoke all on function public.ai_tool_find_site_pages(jsonb) from public, anon, authenticated;
grant execute on function public.ai_tool_find_site_pages(jsonb) to service_role;

-- Prompt ask_public_v5: v4 plus every page of the site through
-- find_site_pages and get_site_data (ai_tools_v6). Public Ask switches to it
-- in a later migration, after ai-lab-run with those tools is deployed.
insert into public.ai_prompt_versions (prompt_id, body, notes)
select 'ask_public_v5',
  replace(replace(replace(body,
    'FixtureShark is a football statistics site covering results and fixtures for English and European leagues, Fantasy Premier League (FPL) data and FixtureShark''s own FPL projections, club finances from published accounts, and UK TV listings.',
    'FixtureShark is a sports statistics site: English and European club football (results, fixtures, tables, club finances, UK TV), Fantasy Premier League (FPL) with FixtureShark''s projections, the NFL (results, standings, players, fantasy projections), tennis (ATP and WTA results, players, tournaments) and men''s international football.'),
    '- The tools cover English and European club football, FPL, club accounts and UK TV listings. They do not cover the NFL, tennis or international teams yet: say so if asked.',
    '- Every page of the site can answer: when no other tool fits (always for the NFL, tennis and international football, and for any page you are asked about), call find_site_pages with English keywords from the question (and section when clear: NFL, Tennis, International), then get_site_data on the best source it lists, choosing columns, filters and order from its columns and notes (codes, units, how to get the latest season). Read again with other filters if the first read misses. Quote figures only from what get_site_data returns; facts in a page''s notes (TV rights, scoring rules) may be quoted as written. Link the page you used with link_pages.'),
    'Answer questions about football, FPL and the data on this site.',
    'Answer questions about football, FPL, the NFL, tennis and the data on this site.'),
  'ask_public_v4 plus every page through find_site_pages and get_site_data (NFL, tennis, international first) (Chris, 2 Dec 2026).'
from public.ai_prompt_versions where prompt_id = 'ask_public_v4'
on conflict (prompt_id) do nothing;

-- Coverage questions: one per page, category "P. Site pages" (notes = the
-- page). Run them in the AI Lab after each change; a page isn't covered until
-- its question is answered from its data.
insert into public.ai_benchmark_questions (question_id, category, question, difficulty, expected_behaviour, expected_objects, ground_truth_sql, notes, volatility) values
('P01', 'P. Site pages', 'What were the NFL scores last week?', 1, 'answer', '{nfl_games}', null, 'page:/nfl/fixtures', 'live'),
('P02', 'P. Site pages', 'How can I watch the NFL in the UK?', 1, 'answer', '{}', null, 'page:/nfl/tv-guide', 'stable'),
('P03', 'P. Site pages', 'Who leads the AFC East this season?', 1, 'answer', '{nfl_standings}', $q$select team_name, won, lost from public.nfl_standings where season = (select max(season) from public.nfl_standings) and conference = 'AFC' and division = 'East' order by division_rank limit 1$q$, 'page:/nfl/table', 'live'),
('P04', 'P. Site pages', 'How have the Kansas City Chiefs done this season?', 1, 'answer', '{nfl_standings,nfl_games}', null, 'page:/nfl/teams', 'live'),
('P05', 'P. Site pages', 'Which NFL team should I support?', 2, 'answer_with_caveat', '{}', null, 'page:/nfl/pick-my-team', 'stable'),
('P06', 'P. Site pages', 'Which NFL team travels the furthest this season?', 2, 'answer_with_caveat', '{nfl_games}', null, 'page:/nfl/road-trips', 'stable'),
('P07', 'P. Site pages', 'Who won the Super Bowl in the 2023 season?', 1, 'answer', '{nfl_games}', $q$select case when home_score > away_score then home_name else away_name end as champion from public.nfl_games where season = 2023 and game_type = 'SB'$q$, 'page:/nfl/seasons', 'stable'),
('P08', 'P. Site pages', 'Who are the top PPR scorers among running backs this season?', 2, 'answer', '{nfl_player_seasons}', null, 'page:/nfl/players', 'live'),
('P09', 'P. Site pages', 'How many points is a passing touchdown worth in NFL fantasy?', 1, 'answer', '{}', null, 'page:/nfl/scoring-rules', 'stable'),
('P10', 'P. Site pages', 'Which quarterbacks are projected the most fantasy points this week?', 2, 'answer', '{nfl_projections}', null, 'page:/nfl/player-projections', 'live'),
('P11', 'P. Site pages', 'Who does the model favour in the next Chiefs game?', 2, 'answer', '{nfl_game_model,nfl_games}', null, 'page:/nfl/match-projections', 'live'),
('P12', 'P. Site pages', 'Who starts at quarterback for the Bills on the depth chart?', 1, 'answer', '{nfl_depth_latest}', null, 'page:/nfl/snap-outlook', 'live'),
('P13', 'P. Site pages', 'Which defences give up the most fantasy points to wide receivers?', 2, 'answer', '{nfl_points_allowed}', null, 'page:/nfl/fixture-heat-map', 'live'),
('P14', 'P. Site pages', 'Who won the last ATP final in the data?', 1, 'answer', '{tennis_matches}', null, 'page:/tennis/results', 'live'),
('P15', 'P. Site pages', 'Which channel shows the next tennis tournament in the UK?', 1, 'answer', '{tennis_calendar}', null, 'page:/tennis/tv-guide', 'live'),
('P16', 'P. Site pages', 'Who has won the Monte Carlo Masters most often?', 2, 'answer', '{tennis_editions}', null, 'page:/tennis/tournaments', 'stable'),
('P17', 'P. Site pages', 'Who won Wimbledon in 2024?', 1, 'answer', '{tennis_editions}', $q$select winner from public.tennis_editions where year = 2024 and name ilike '%wimbledon%' order by tour$q$, 'page:/tennis/grand-slams', 'stable'),
('P18', 'P. Site pages', 'How many titles has Jannik Sinner won?', 1, 'answer', '{tennis_players}', $q$select name, titles from public.tennis_players where name ilike '%sinner%'$q$, 'page:/tennis/players', 'live'),
('P19', 'P. Site pages', 'Who won the most ATP titles in 2023?', 2, 'answer', '{tennis_editions}', null, 'page:/tennis/seasons', 'stable'),
('P20', 'P. Site pages', 'What is the head-to-head between Alcaraz and Sinner?', 2, 'answer', '{tennis_matches}', null, 'page:/tennis/head-to-head', 'live'),
('P21', 'P. Site pages', 'When do England play next and what are their chances?', 1, 'answer', '{intl_fixtures}', null, 'page:/international/fixtures', 'live'),
('P22', 'P. Site pages', 'Where can I watch Scotland''s next game?', 1, 'answer', '{intl_fixtures}', null, 'page:/international/tv-guide', 'live'),
('P23', 'P. Site pages', 'Who won Euro 2024?', 1, 'answer', '{intl_edition_summary}', $q$select winner from public.intl_edition_summary where competition ilike '%euro%' and season_start = 2024$q$, 'page:/international/tournaments', 'stable'),
('P24', 'P. Site pages', 'What is England''s head-to-head record against Germany?', 1, 'answer', '{intl_pair_records}', $q$select * from public.intl_pair_records where (team_a = 'England' and team_b = 'Germany') or (team_a = 'Germany' and team_b = 'England')$q$, 'page:/international/teams', 'stable'),
('P25', 'P. Site pages', 'Which club supplies the most international players?', 1, 'answer', '{intl_club_callups}', $q$select club, players from public.intl_club_callups where club <> 'Free agent' order by players desc limit 1$q$, 'page:/international/clubs', 'live'),
('P26', 'P. Site pages', 'Which team was world number one in 1970?', 1, 'answer', '{intl_team_year_elo}', $q$select team from public.intl_team_year_elo where year = 1970 and rank = 1$q$, 'page:/international/history', 'stable')
on conflict (question_id) do nothing;
