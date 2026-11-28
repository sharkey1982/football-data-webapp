-- GW12 Nottingham Forest v Chelsea (117, Fri 27 Nov) and Leeds v Coventry
-- (115, Sat 28 Nov): both XIs, formations and substitutions from Chris's BBC
-- screenshots (19:10). Every starter and substitution checked against FPL
-- live minutes; FPL shows no other substitute appearances, so coverage is
-- complete. Keeper at the TOP: the left of the image is the team's right.
-- Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select v.fixture_id, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Nottingham Forest 3-4-2-1
    (117, 37, 467, 'GK', 'Sels'), (117, 37, 474, 'RCB', 'Jair Cunha'), (117, 37, 471, 'CB', 'Milenković'), (117, 37, 472, 'LCB', 'Murillo'),
    (117, 37, 201, 'RWB', 'Muñoz'), (117, 37, 486, 'DM', 'McAtee'), (117, 37, 558, 'DM', 'Schlager'), (117, 37, 469, 'LWB', 'N. Williams'),
    (117, 37, 491, 'RAM', 'Igor Jesus'), (117, 37, 480, 'LAM', 'Gibbs-White'), (117, 37, 167, 'CF', 'Delap'),
    -- Chelsea 4-2-3-1
    (117, 20, 28, 'GK', 'E. Martínez'), (117, 20, 151, 'RB', 'Acheampong'), (117, 20, 145, 'RCB', 'Fofana'), (117, 20, 159, 'LCB', 'Caicedo'),
    (117, 20, 583, 'LB', 'Chavarría'), (117, 20, 161, 'DM', 'Lavia'), (117, 20, 101, 'DM', 'Henderson'), (117, 20, 156, 'RW', 'Pedro Neto'),
    (117, 20, 154, 'AM', 'Palmer'), (117, 20, 40, 'LW', 'Rogers'), (117, 20, 136, 'CF', 'Welbeck'),
    -- Leeds 3-4-2-1
    (115, 36, 385, 'GK', 'Trafford'), (115, 36, 332, 'RCB', 'Justin'), (115, 36, 598, 'CB', 'Elvedi'), (115, 36, 334, 'LCB', 'Muharemović'),
    (115, 36, 330, 'RWB', 'Bogle'), (115, 36, 338, 'DM', 'Ampadu'), (115, 36, 345, 'DM', 'Tanaka'), (115, 36, 331, 'LWB', 'Gudmundsson'),
    (115, 36, 339, 'RAM', 'Longstaff'), (115, 36, 336, 'LAM', 'Okafor'), (115, 36, 346, 'CF', 'Calvert-Lewin'),
    -- Coventry 3-4-2-1
    (115, 48, 110, 'GK', 'Rushworth'), (115, 48, 173, 'RCB', 'B. Thomas'), (115, 48, 91, 'CB', 'Pinnock'), (115, 48, 656, 'LCB', 'Mfuni'),
    (115, 48, 175, 'RWB', 'van Ewijk'), (115, 48, 104, 'DM', 'Onyeka'), (115, 48, 584, 'DM', 'Hamer'), (115, 48, 176, 'LWB', 'Dasilva'),
    (115, 48, 185, 'RAM', 'Sakamoto'), (115, 48, 183, 'LAM', 'Rudoni'), (115, 48, 599, 'CF', 'Cherif')
  ) as v(fixture_id, team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select v.fixture_id, v.team_id, f.season_id, v.formation, 'bbc_screenshot', 1
  from (values (117, 37, '3-4-2-1'), (117, 20, '4-2-3-1'), (115, 36, '3-4-2-1'), (115, 48, '3-4-2-1')) as v(fixture_id, team_id, formation)
  join public.fixtures f on f.fixture_id = v.fixture_id
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Nottingham Forest
  (117, 37, 491, 483, 72, 'Igor Jesus', 'Ndoye', 'bbc_screenshot'),
  (117, 37, 558, 488, 84, 'Schlager', 'I. Sangaré', 'bbc_screenshot'),
  (117, 37, 167, 490, 84, 'Delap', 'Wood', 'bbc_screenshot'),
  (117, 37, 486, 489, 93, 'McAtee', 'Yates', 'bbc_screenshot'),
  -- Chelsea
  (117, 20, 136, 170, 46, 'Welbeck', 'Emegha', 'bbc_screenshot'),
  (117, 20, 145, 149, 56, 'Fofana', 'Colwill', 'bbc_screenshot'),
  (117, 20, 151, 152, 85, 'Acheampong', 'Palestra', 'bbc_screenshot'),
  (117, 20, 101, 164, 85, 'Henderson', 'Geovany Quenda', 'bbc_screenshot'),
  -- Leeds
  (115, 36, 345, 335, 70, 'Tanaka', 'Stach', 'bbc_screenshot'),
  (115, 36, 336, 337, 70, 'Okafor', 'Aaronson', 'bbc_screenshot'),
  (115, 36, 339, 260, 70, 'Longstaff', 'H. Wilson', 'bbc_screenshot'),
  (115, 36, 346, 347, 77, 'Calvert-Lewin', 'Nmecha', 'bbc_screenshot'),
  (115, 36, 331, 641, 83, 'Gudmundsson', 'Bard', 'bbc_screenshot'),
  -- Coventry
  (115, 48, 104, 184, 63, 'Onyeka', 'Grimes', 'bbc_screenshot'),
  (115, 48, 183, 655, 63, 'Rudoni', 'Gboho', 'bbc_screenshot'),
  (115, 48, 599, 195, 63, 'Cherif', 'Simms', 'bbc_screenshot'),
  (115, 48, 185, 194, 64, 'Sakamoto', 'Thomas-Asante', 'bbc_screenshot'),
  (115, 48, 584, 188, 77, 'Hamer', 'Torp', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (117, 37, 'bbc_screenshot', true), (117, 20, 'bbc_screenshot', true),
       (115, 36, 'bbc_screenshot', true), (115, 48, 'bbc_screenshot', true)
on conflict do nothing;
