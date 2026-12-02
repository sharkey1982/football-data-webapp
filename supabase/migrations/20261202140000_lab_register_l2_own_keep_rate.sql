-- ============================================================================
-- Model Lab: register L2 (each player's own chance of keeping his place)
-- BEFORE it is scored. Chris, 2 Dec 2026, on every regular starter showing
-- 88% to start in GW14: "Yes check on model data and continue with
-- recommendations". Code: scripts/lab_l2_keep_rate.py (L1's data, features
-- and registered code; only the keep step changes). Safe to re-run.
-- ============================================================================
insert into public.lab_experiments
  (experiment_id, title, question, benchmark, primary_metric, decision_rule,
   tuning_seasons, validation_seasons, holdout_seasons, data_notes)
values
(
  'L2_own_keep_rate',
  'L1 with each player''s own chance of keeping his place',
  'Does L1 improve if a player who started the side''s last league game keeps his place with his own rate rather than one pooled 0.88? '
  || 'r_i = (k_i + m x r) / (n_i + m), capped at r_max, where n_i = earlier gameweeks this season in which he started the previous league game and '
  || 'was fit (FPL chance >= 75% at the deadline) and k_i = how many of those he started again. Keepers keep r_gk 0.98. Everything else is L1''s '
  || 'registered code with its production parameters (r_gk 0.98, e 0.7, c 1.0, a 0.15). Three parameters (r, m, r_max) chosen on tuning by Brier '
  || 'from a 60-point grid (r 0.86/0.88/0.90, m 2/4/8/16/32, r_max 0.95/0.97/0.98/0.99).',
  'The published production model: start_probability in the latest pre-deadline snapshot, which from GW12 is L1 itself. Also reported: L1 recomputed '
  || 'with r 0.88 on the same rows.',
  'Brier score and log loss of start probability over every player in the published pre-deadline snapshot whose side played once that gameweek; '
  || 'secondary: starters right (predicted XI v actual starters).',
  'Adopt iff, over the holdout (GW12-13 of 2026/27), (1) L2 beats the published model on BOTH Brier score and log loss, AND (2) L2''s predicted XIs '
  || 'get at least as many starters right. Scored once, after every GW13 side has 11 recorded starts. Validation (GW9-11) is reported, not decisive.',
  array[2026], array[2026], array[2026],
  'Gameweek splits inside 2026/27: tuning GW2-8, validation GW9-11 (GW11 was L1''s holdout), holdout GW12-13 (GW13 in play when registered). '
  || 'Disclosures: (1) before registration, the GW14 projections were seen to give 179 of 199 firm starters exactly 0.880 (L1''s pooled r); no L2 '
  || 'variant was run on any data. (2) GW12 line-ups were recorded from BBC screenshots and checked against FPL minutes. (3) History is this season '
  || 'only, so early gameweeks carry little of a player''s own record; the prior m governs that.'
)
on conflict (experiment_id) do nothing;
