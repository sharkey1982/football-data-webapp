-- GW12 Man Utd v Brentford (116, Sat 28 Nov): both XIs, formations and
-- substitutions from Chris's BBC screenshots (19:11). Every starter and
-- substitution checked against FPL live minutes (Ouattara is FPL's O.Dango,
-- Diallo is Amad); FPL shows no other substitute appearances, so coverage is
-- complete. Keeper at the TOP: the left of the image is the team's right.
-- Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select 116, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Man Utd 4-2-3-1
    (5, 412, 'GK', 'Lammens'), (5, 417, 'RB', 'Diogo Dalot'), (5, 420, 'RCB', 'Yoro'), (5, 418, 'LCB', 'Maguire'),
    (5, 419, 'LB', 'L. Martínez'), (5, 43, 'DM', 'Tielemans'), (5, 432, 'DM', 'Mainoo'), (5, 431, 'RW', 'A. Diallo'),
    (5, 426, 'AM', 'Bruno Fernandes'), (5, 415, 'LW', 'Dorgu'), (5, 440, 'CF', 'Zirkzee'),
    -- Brentford 4-2-3-1
    (23, 82, 'GK', 'Kelleher'), (23, 88, 'RB', 'Kayode'), (23, 87, 'RCB', 'Ajer'), (23, 85, 'LCB', 'van den Berg'),
    (23, 86, 'LB', 'Lewis-Potter'), (23, 565, 'DM', 'M. Sangaré'), (23, 98, 'DM', 'Janelt'), (23, 95, 'RW', 'Ouattara'),
    (23, 96, 'AM', 'Damsgaard'), (23, 105, 'LW', 'Anthony'), (23, 108, 'CF', 'C. Wilson')
  ) as v(team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select 116, v.team_id, f.season_id, '4-2-3-1', 'bbc_screenshot', 1
  from (values (5), (23)) as v(team_id) join public.fixtures f on f.fixture_id = 116
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Man Utd
  (116, 5, 419, 423, 46, 'L. Martínez', 'Shaw', 'bbc_screenshot'),
  (116, 5, 431, 427, 46, 'A. Diallo', 'Mbeumo', 'bbc_screenshot'),
  (116, 5, 440, 428, 63, 'Zirkzee', 'Matheus Cunha', 'bbc_screenshot'),
  (116, 5, 415, 435, 70, 'Dorgu', 'Lacey', 'bbc_screenshot'),
  (116, 5, 43, 430, 83, 'Tielemans', 'Mount', 'bbc_screenshot'),
  -- Brentford
  (116, 23, 108, 94, 53, 'C. Wilson', 'Schade', 'bbc_screenshot'),
  (116, 23, 96, 97, 70, 'Damsgaard', 'M. Jensen', 'bbc_screenshot'),
  (116, 23, 105, 620, 87, 'Anthony', 'Diouf', 'bbc_screenshot'),
  (116, 23, 95, 100, 87, 'Ouattara', 'Fábio Carvalho', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (116, 5, 'bbc_screenshot', true), (116, 23, 'bbc_screenshot', true)
on conflict do nothing;
