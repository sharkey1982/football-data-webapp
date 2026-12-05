-- ============================================================================
-- Model Lab: register L3 (after a short-turnaround league game, start from the
-- rested XI before it) BEFORE it is scored. Chris, 5 Dec 2026, after GW14's
-- Saturday line-ups (74 of 99 starters right; about half the misses were
-- GW13 midweek starters back on the bench): "Ok continue with
-- recommendations". Code: scripts/lab_l3_rested_base.py. Safe to re-run.
-- ============================================================================
insert into public.lab_experiments
  (experiment_id, title, question, benchmark, primary_metric, decision_rule,
   tuning_seasons, validation_seasons, holdout_seasons, data_notes)
values
(
  'L3_rested_base',
  'L1 starting from the rested XI after a short-turnaround league game',
  'Does L1 improve if, when a side''s last league game came at most 4 days (96 hours) after the one before it and that earlier game did not, '
  || 'it starts from the earlier (rested) game''s XI instead of the last one? "Started last" and "minutes last time" are read from that game; '
  || 'everything else is L1''s production code and parameters (r 0.88, r_gk 0.98, e 0.7, c 1.0, a 0.15). No parameter is tuned: the 4-day rule '
  || 'is fixed at registration.',
  'The published production model: start_probability in the latest pre-deadline snapshot (L1). Also reported: L1 recomputed on the same rows.',
  'Brier score and log loss of start probability over every player in the published pre-deadline snapshot, on the side-games where the rule '
  || 'changes the base (elsewhere L3 is L1 by construction); secondary: starters right (predicted XI v actual starters).',
  'Adopt iff, over the holdout (GW15-21 of 2026/27), on the side-games where the rule changes the base: (1) L3 beats the published model on BOTH '
  || 'Brier score and log loss, AND (2) L3''s predicted XIs get at least as many starters right. Scored once, after every GW21 side has 11 '
  || 'recorded starts. Validation (GW14) is reported, not decisive.',
  array[2026], array[2026], array[2026],
  'No tuning split: FPL start records exist only for 2026/27, whose only congested league round so far is GW13 -> GW14. Validation GW14; '
  || 'holdout GW15-21 (Christmas and New Year rounds). Disclosures: (1) before registration, GW14''s Saturday line-ups for 16 sides were compared '
  || 'by hand with the published model (about 10 of 25 misses were GW13 starters dropped), which is why GW14 is not decisive; no L3 variant was '
  || 'run on any data. (2) The 4-day threshold was chosen by reasoning about the calendar (midweek rounds sit 3-4 days from the weekends), not '
  || 'from data. (3) In runs of short games (29 Dec - 3 Jan) the rule falls back to the last XI.'
)
on conflict (experiment_id) do nothing;
