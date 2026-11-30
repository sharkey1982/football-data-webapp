-- GW12 Brighton v Newcastle (110) and Everton v Liverpool (112), Sun 29 Nov:
-- both XIs, formations and substitutions from Chris's BBC screenshots
-- (Mon 30 Nov 03:39). Every starter and substitution checked against FPL
-- live minutes (BBC's Rutter is FPL's Georginio; Brighton's Wieffer came on
-- at 46 and went off at 78); FPL shows no other substitute appearances, so
-- coverage is complete. Keeper at the TOP: the left of the image is the
-- team's right. Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select v.fixture_id, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Brighton 4-2-3-1
    (110, 25, 109, 'GK', 'Verbruggen'), (110, 25, 113, 'RB', 'Kadıoğlu'), (110, 25, 504, 'RCB', 'Vušković'), (110, 25, 120, 'LCB', 'Svoboda'),
    (110, 25, 114, 'LB', 'Boscagli'), (110, 25, 124, 'DM', 'Groß'), (110, 25, 639, 'DM', 'Chema Andrés'), (110, 25, 127, 'RW', 'D. Gómez'),
    (110, 25, 129, 'AM', 'Ayari'), (110, 25, 115, 'LW', 'De Cuyper'), (110, 25, 125, 'CF', 'Rutter'),
    -- Newcastle 4-2-3-1
    (110, 17, 567, 'GK', 'Horníček'), (110, 17, 450, 'RB', 'Livramento'), (110, 17, 445, 'RCB', 'Thiaw'), (110, 17, 448, 'LCB', 'Burn'),
    (110, 17, 449, 'LB', 'Hall'), (110, 17, 459, 'DM', 'Miley'), (110, 17, 456, 'DM', 'J. Ramsey'), (110, 17, 454, 'RW', 'Elanga'),
    (110, 17, 460, 'AM', 'Willock'), (110, 17, 453, 'LW', 'Barnes'), (110, 17, 465, 'CF', 'Osula'),
    -- Everton 4-2-3-1
    (112, 4, 226, 'GK', 'Pickford'), (112, 4, 232, 'RB', 'O''Brien'), (112, 4, 231, 'RCB', 'Keane'), (112, 4, 230, 'LCB', 'Branthwaite'),
    (112, 4, 233, 'LB', 'Mykolenko'), (112, 4, 239, 'DM', 'Garner'), (112, 4, 247, 'DM', 'Hackney'), (112, 4, 245, 'RW', 'Dibling'),
    (112, 4, 236, 'AM', 'Dewsbury-Hall'), (112, 4, 238, 'LW', 'Grealish'), (112, 4, 249, 'CF', 'Barry'),
    -- Liverpool 4-2-3-1
    (112, 15, 350, 'GK', 'Alisson'), (112, 15, 357, 'RB', 'Frimpong'), (112, 15, 362, 'RCB', 'Jacquet'), (112, 15, 356, 'LCB', 'van Dijk'),
    (112, 15, 358, 'LB', 'Kerkez'), (112, 15, 368, 'DM', 'Szoboszlai'), (112, 15, 372, 'DM', 'Mac Allister'), (112, 15, 369, 'RW', 'Ngumoha'),
    (112, 15, 366, 'AM', 'Wirtz'), (112, 15, 627, 'LW', 'Barcola'), (112, 15, 379, 'CF', 'Isak')
  ) as v(fixture_id, team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select v.fixture_id, v.team_id, f.season_id, '4-2-3-1', 'bbc_screenshot', 1
  from (values (110, 25), (110, 17), (112, 4), (112, 15)) as v(fixture_id, team_id)
  join public.fixtures f on f.fixture_id = v.fixture_id
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Brighton
  (110, 25, 504, 328, 44, 'Vušković', 'Struijk', 'bbc_screenshot'),
  (110, 25, 114, 130, 46, 'Boscagli', 'Wieffer', 'bbc_screenshot'),
  (110, 25, 113, 138, 67, 'Kadıoğlu', 'Kostoulas', 'bbc_screenshot'),
  (110, 25, 127, 122, 67, 'D. Gómez', 'Minteh', 'bbc_screenshot'),
  (110, 25, 130, 600, 78, 'Wieffer', 'Osman', 'bbc_screenshot'),
  -- Newcastle
  (110, 17, 465, 464, 67, 'Osula', 'Wissa', 'bbc_screenshot'),
  (110, 17, 460, 457, 71, 'Willock', 'J. Murphy', 'bbc_screenshot'),
  (110, 17, 450, 593, 84, 'Livramento', 'Dedić', 'bbc_screenshot'),
  (110, 17, 456, 559, 84, 'J. Ramsey', 'Bamba', 'bbc_screenshot'),
  -- Everton
  (112, 4, 247, 244, 73, 'Hackney', 'Armstrong', 'bbc_screenshot'),
  (112, 4, 245, 242, 74, 'Dibling', 'T. George', 'bbc_screenshot'),
  (112, 4, 238, 209, 89, 'Grealish', 'B. Johnson', 'bbc_screenshot'),
  (112, 4, 236, 243, 89, 'Dewsbury-Hall', 'Alcaraz', 'bbc_screenshot'),
  (112, 4, 249, 246, 93, 'Barry', 'Röhl', 'bbc_screenshot'),
  -- Liverpool
  (112, 15, 369, 375, 59, 'Ngumoha', 'Nyoni', 'bbc_screenshot'),
  (112, 15, 357, 377, 74, 'Frimpong', 'Víctor Muñoz', 'bbc_screenshot'),
  (112, 15, 627, 579, 74, 'Barcola', 'R. Araujo', 'bbc_screenshot'),
  (112, 15, 366, 381, 89, 'Wirtz', 'Koumas', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (110, 25, 'bbc_screenshot', true), (110, 17, 'bbc_screenshot', true),
       (112, 4, 'bbc_screenshot', true), (112, 15, 'bbc_screenshot', true)
on conflict do nothing;
