-- GW12 Ipswich v Aston Villa (114, Sat 28 Nov): both XIs, formations and
-- substitutions from Chris's BBC screenshots (20:24). Every starter and
-- substitution checked against FPL live minutes (BBC's "Issahaku" / "A.
-- Fatawu" is FPL's Fatawu); FPL shows no other substitute appearances, so
-- coverage is complete. Keeper at the TOP: the left of the image is the
-- team's right. Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select 114, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Ipswich 4-2-3-1
    (31, 300, 'GK', 'Walton'), (31, 592, 'RB', 'A. Ouattara'), (31, 259, 'RCB', 'Diop'), (31, 304, 'LCB', 'O''Shea'),
    (31, 305, 'LB', 'Davis'), (31, 619, 'DM', 'Palacios'), (31, 267, 'DM', 'Lukić'), (31, 315, 'RW', 'Fatawu'),
    (31, 591, 'AM', 'Enciso'), (31, 313, 'LW', 'Clarke'), (31, 316, 'CF', 'Emersonn'),
    -- Aston Villa 4-2-3-1
    (10, 597, 'GK', 'Suzuki'), (10, 630, 'RB', 'Harwood-Bellis'), (10, 37, 'RCB', 'Lindelöf'), (10, 34, 'LCB', 'Pau Torres'),
    (10, 36, 'LB', 'Maatsen'), (10, 47, 'DM', 'Kamara'), (10, 54, 'DM', 'João Gomes'), (10, 52, 'RW', 'Alysson'),
    (10, 45, 'AM', 'McGinn'), (10, 53, 'LW', 'Manzambi'), (10, 166, 'CF', 'N. Jackson')
  ) as v(team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select 114, v.team_id, f.season_id, '4-2-3-1', 'bbc_screenshot', 1
  from (values (31), (10)) as v(team_id) join public.fixtures f on f.fixture_id = 114
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Ipswich
  (114, 31, 619, 571, 68, 'Palacios', 'Florentino', 'bbc_screenshot'),
  (114, 31, 313, 318, 74, 'Clarke', 'Philogene', 'bbc_screenshot'),
  (114, 31, 316, 640, 74, 'Emersonn', 'Flemming', 'bbc_screenshot'),
  -- Aston Villa
  (114, 10, 630, 32, 68, 'Harwood-Bellis', 'Cash', 'bbc_screenshot'),
  (114, 10, 52, 631, 68, 'Alysson', 'Mbaye', 'bbc_screenshot'),
  (114, 10, 54, 46, 78, 'João Gomes', 'Barkley', 'bbc_screenshot'),
  (114, 10, 45, 618, 78, 'McGinn', 'Goretzka', 'bbc_screenshot'),
  (114, 10, 166, 582, 83, 'N. Jackson', 'Madjo', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (114, 31, 'bbc_screenshot', true), (114, 10, 'bbc_screenshot', true)
on conflict do nothing;
