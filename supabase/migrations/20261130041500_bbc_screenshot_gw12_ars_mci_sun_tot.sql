-- GW12 Arsenal v Man City (109) and Sunderland v Spurs (118), Sun 29 Nov:
-- both XIs, formations and substitutions from Chris's BBC screenshots
-- (Mon 30 Nov 03:42). Every starter and substitution checked against FPL
-- live minutes (BBC's "J. Bi" is FPL's Jocelin.T; Sunderland's Meunier was
-- sent off on 12 minutes); FPL shows no other substitute appearances, so
-- coverage is complete. Keeper at the TOP: the left of the image is the
-- team's right. Safe to re-run.
insert into public.fixture_lineup_positions (fixture_id, team_id, fpl_player_id, tactical_role, name_source, source_name)
select v.fixture_id, v.team_id, v.fpl_player_id, v.role, v.name, 'bbc_screenshot'
  from (values
    -- Arsenal 4-2-3-1
    (109, 1, 1, 'GK', 'Raya'), (109, 1, 5, 'RB', 'J. Timber'), (109, 1, 31, 'RCB', 'Konsa'), (109, 1, 4, 'LCB', 'Gabriel'),
    (109, 1, 8, 'LB', 'Calafiori'), (109, 1, 452, 'DM', 'Bruno Guimarães'), (109, 1, 17, 'DM', 'Merino'), (109, 1, 16, 'RW', 'Madueke'),
    (109, 1, 15, 'AM', 'Ødegaard'), (109, 1, 557, 'LW', 'Tzolis'), (109, 1, 26, 'CF', 'Havertz'),
    -- Man City 4-2-3-1
    (109, 18, 384, 'GK', 'Donnarumma'), (109, 18, 389, 'RB', 'Matheus Nunes'), (109, 18, 393, 'RCB', 'Khusanov'), (109, 18, 388, 'LCB', 'Guéhi'),
    (109, 18, 391, 'LB', 'Gvardiol'), (109, 18, 616, 'DM', 'Bouaddi'), (109, 18, 481, 'DM', 'E. Anderson'), (109, 18, 237, 'RW', 'Ndiaye'),
    (109, 18, 155, 'AM', 'E. Fernández'), (109, 18, 400, 'LW', 'Doku'), (109, 18, 411, 'CF', 'Haaland'),
    -- Sunderland 4-2-3-1
    (118, 12, 529, 'GK', 'Roefs'), (118, 12, 541, 'RB', 'Meunier'), (118, 12, 533, 'RCB', 'Mukiele'), (118, 12, 539, 'LCB', 'O''Nien'),
    (118, 12, 536, 'LB', 'Reinildo'), (118, 12, 613, 'DM', 'Ahoka'), (118, 12, 545, 'DM', 'Sadiki'), (118, 12, 534, 'RW', 'Hume'),
    (118, 12, 542, 'AM', 'Le Fée'), (118, 12, 549, 'LW', 'Talbi'), (118, 12, 553, 'CF', 'Isidor'),
    -- Spurs 4-2-3-1
    (118, 14, 496, 'GK', 'Kinský'), (118, 14, 522, 'RB', 'Gray'), (118, 14, 112, 'RCB', 'van Hecke'), (118, 14, 503, 'LCB', 'van de Ven'),
    (118, 14, 502, 'LB', 'Robertson'), (118, 14, 455, 'DM', 'Tonali'), (118, 14, 516, 'DM', 'Bentancur'), (118, 14, 512, 'RW', 'Kudus'),
    (118, 14, 515, 'AM', 'Maddison'), (118, 14, 401, 'LW', 'Omar Marmoush'), (118, 14, 526, 'CF', 'Solanke')
  ) as v(fixture_id, team_id, fpl_player_id, role, name)
on conflict do nothing;

insert into public.team_match_tactics (fixture_id, team_id, season_id, formation, source_name, confidence)
select v.fixture_id, v.team_id, f.season_id, '4-2-3-1', 'bbc_screenshot', 1
  from (values (109, 1), (109, 18), (118, 12), (118, 14)) as v(fixture_id, team_id)
  join public.fixtures f on f.fixture_id = v.fixture_id
on conflict (fixture_id, team_id, source_name) do nothing;

insert into public.fixture_lineup_substitutions (fixture_id, team_id, player_off_fpl_id, player_on_fpl_id, minute, name_off, name_on, source_name)
values
  -- Arsenal
  (109, 1, 8, 9, 46, 'Calafiori', 'Hincapié', 'bbc_screenshot'),
  (109, 1, 17, 7, 58, 'Merino', 'Lewis-Skelly', 'bbc_screenshot'),
  (109, 1, 557, 14, 58, 'Tzolis', 'Eze', 'bbc_screenshot'),
  (109, 1, 15, 25, 58, 'Ødegaard', 'Gyökeres', 'bbc_screenshot'),
  (109, 1, 16, 20, 80, 'Madueke', 'Dowman', 'bbc_screenshot'),
  -- Man City
  (109, 18, 400, 398, 67, 'Doku', 'Foden', 'bbc_screenshot'),
  (109, 18, 155, 387, 67, 'E. Fernández', 'O''Reilly', 'bbc_screenshot'),
  (109, 18, 237, 406, 77, 'Ndiaye', 'Kovačić', 'bbc_screenshot'),
  -- Sunderland
  (118, 12, 542, 548, 69, 'Le Fée', 'Rigg', 'bbc_screenshot'),
  (118, 12, 549, 646, 76, 'Talbi', 'M. Fofana', 'bbc_screenshot'),
  (118, 12, 553, 551, 76, 'Isidor', 'N. Angulo', 'bbc_screenshot'),
  (118, 12, 545, 550, 82, 'Sadiki', 'J. Bi', 'bbc_screenshot'),
  -- Spurs
  (118, 14, 401, 601, 71, 'Omar Marmoush', 'Williams-Barnett', 'bbc_screenshot'),
  (118, 14, 515, 519, 71, 'Maddison', 'Gallagher', 'bbc_screenshot'),
  (118, 14, 512, 521, 76, 'Kudus', 'Kulusevski', 'bbc_screenshot'),
  (118, 14, 502, 506, 91, 'Robertson', 'Udogie', 'bbc_screenshot'),
  (118, 14, 455, 525, 91, 'Tonali', 'Mateus Fernandes', 'bbc_screenshot')
on conflict do nothing;

insert into public.fixture_lineup_sub_coverage (fixture_id, team_id, source_name, complete)
values (109, 1, 'bbc_screenshot', true), (109, 18, 'bbc_screenshot', true),
       (118, 12, 'bbc_screenshot', true), (118, 14, 'bbc_screenshot', true)
on conflict do nothing;
