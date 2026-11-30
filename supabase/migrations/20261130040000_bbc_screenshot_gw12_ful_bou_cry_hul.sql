-- GW12 Fulham v Bournemouth (113) and Crystal Palace v Hull (111), Sun 29
-- Nov: both XIs, formations and substitutions from Chris's BBC screenshots
-- (Mon 30 Nov 03:40). Every starter and substitution checked against FPL
-- live minutes; FPL shows no other substitute appearances, so coverage is
-- complete. Keeper at the TOP: the left of the image is the team's right.
-- Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select v.fixture_id, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Fulham 4-2-3-1
    (113, 32, 250, 'GK', 'Leno'), (113, 32, 256, 'RB', 'Tete'), (113, 32, 650, 'RCB', 'Affengruber'), (113, 32, 257, 'LCB', 'Bassey'),
    (113, 32, 269, 'LB', 'Sessegnon'), (113, 32, 265, 'DM', 'Berge'), (113, 32, 580, 'DM', 'Charles'), (113, 32, 569, 'RW', 'Gonzalo García'),
    (113, 32, 268, 'AM', 'King'), (113, 32, 261, 'LW', 'Iwobi'), (113, 32, 271, 'CF', 'Rodrigo Muniz'),
    -- Bournemouth 4-2-3-1
    (113, 30, 57, 'GK', 'Petrović'), (113, 30, 64, 'RB', 'A. Smith'), (113, 30, 60, 'RCB', 'J. Hill'), (113, 30, 566, 'LCB', 'António Silva'),
    (113, 30, 61, 'LB', 'Truffert'), (113, 30, 73, 'DM', 'Adams'), (113, 30, 75, 'DM', 'Christie'), (113, 30, 67, 'RW', 'Rayan'),
    (113, 30, 78, 'AM', 'Kroupi'), (113, 30, 68, 'LW', 'Tavernier'), (113, 30, 79, 'CF', 'Evanilson'),
    -- Crystal Palace 4-2-3-1
    (111, 2, 198, 'GK', 'D. Henderson'), (111, 2, 207, 'RB', 'Mingueza'), (111, 2, 153, 'RCB', 'Disasi'), (111, 2, 202, 'LCB', 'Richards'),
    (111, 2, 204, 'LB', 'Mitchell'), (111, 2, 213, 'DM', 'Lerma'), (111, 2, 210, 'DM', 'Wharton'), (111, 2, 241, 'RW', 'McNeil'),
    (111, 2, 214, 'AM', 'Kamada'), (111, 2, 42, 'LW', 'Guessand'), (111, 2, 222, 'CF', 'Strand Larsen'),
    -- Hull 5-4-1
    (111, 8, 572, 'GK', 'Tzolakis'), (111, 8, 638, 'RWB', 'Norton-Cuffy'), (111, 8, 279, 'RCB', 'Ajayi'), (111, 8, 277, 'CB', 'Egan'),
    (111, 8, 586, 'LCB', 'Mendy'), (111, 8, 576, 'LWB', 'Stroud'), (111, 8, 286, 'RM', 'Belloumi'), (111, 8, 589, 'CM', 'Gourna-Douath'),
    (111, 8, 290, 'CM', 'Slater'), (111, 8, 642, 'LM', 'S. Thomas'), (111, 8, 295, 'CF', 'McBurnie')
  ) as v(fixture_id, team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select v.fixture_id, v.team_id, f.season_id, v.formation, 'bbc_screenshot', 1
  from (values (113, 32, '4-2-3-1'), (113, 30, '4-2-3-1'), (111, 2, '4-2-3-1'), (111, 8, '5-4-1')) as v(fixture_id, team_id, formation)
  join public.fixtures f on f.fixture_id = v.fixture_id
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Fulham
  (113, 32, 269, 254, 60, 'Sessegnon', 'A. Robinson', 'bbc_screenshot'),
  (113, 32, 569, 635, 60, 'Gonzalo García', 'H. Larsson', 'bbc_screenshot'),
  (113, 32, 256, 258, 75, 'Tete', 'Castagne', 'bbc_screenshot'),
  (113, 32, 261, 570, 75, 'Iwobi', 'César Palacios', 'bbc_screenshot'),
  (113, 32, 580, 266, 79, 'Charles', 'Cairney', 'bbc_screenshot'),
  -- Bournemouth
  (113, 30, 75, 69, 60, 'Christie', 'A. Scott', 'bbc_screenshot'),
  (113, 30, 78, 70, 60, 'Kroupi', 'Kluivert', 'bbc_screenshot'),
  (113, 30, 64, 62, 77, 'A. Smith', 'Diakité', 'bbc_screenshot'),
  (113, 30, 67, 74, 77, 'Rayan', 'Brooks', 'bbc_screenshot'),
  (113, 30, 79, 81, 85, 'Evanilson', 'Á. Rodríguez', 'bbc_screenshot'),
  -- Crystal Palace
  (111, 2, 213, 644, 46, 'Lerma', 'Q. Timber', 'bbc_screenshot'),
  (111, 2, 207, 588, 71, 'Mingueza', 'Khalaili', 'bbc_screenshot'),
  (111, 2, 214, 224, 72, 'Kamada', 'Nketiah', 'bbc_screenshot'),
  (111, 2, 241, 647, 72, 'McNeil', 'Osorio', 'bbc_screenshot'),
  (111, 2, 42, 595, 82, 'Guessand', 'Gozo', 'bbc_screenshot'),
  -- Hull
  (111, 8, 642, 282, 77, 'S. Thomas', 'Giles', 'bbc_screenshot'),
  (111, 8, 589, 289, 77, 'Gourna-Douath', 'Crooks', 'bbc_screenshot'),
  (111, 8, 286, 617, 84, 'Belloumi', 'Cho', 'bbc_screenshot'),
  (111, 8, 295, 632, 84, 'McBurnie', 'Ansah', 'bbc_screenshot'),
  (111, 8, 290, 645, 87, 'Slater', 'Mouzakitis', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (113, 32, 'bbc_screenshot', true), (113, 30, 'bbc_screenshot', true),
       (111, 2, 'bbc_screenshot', true), (111, 8, 'bbc_screenshot', true)
on conflict do nothing;
