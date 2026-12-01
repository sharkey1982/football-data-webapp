-- ============================================================================
-- Model Lab: register M1 (Premier League match model rated on goals + shots
-- on target, with recency and season weighting) BEFORE it is scored.
-- Chris, 1 Dec 2026, on Spurs v Fulham (model 39% Spurs win, market 52%):
-- "The last 2 seasons just isn't the right way to do this. They started the
-- season badly but now seem strong." / "Yes continue with recommendations".
-- Code: scripts/lab_m1_form.py (tests scripts/test_lab_m1_form.py), Model
-- Lab job m1. Safe to re-run.
-- ============================================================================

insert into public.lab_experiments
  (experiment_id, title, question, benchmark, primary_metric, decision_rule,
   tuning_seasons, validation_seasons, holdout_seasons, data_notes)
values
(
  'M1_form_sot',
  'Premier League match model rated on a blend of goals and shots on target, with how fast old matches fade and how much earlier seasons count tuned',
  'Does rating teams on y = (1 - w) x goals + w x kappa x shots on target (kappa = goals per shot on target in the weighted window), with match '
  || 'weights 0.5^(days ago / h) x (p for matches from an earlier season), forecast Premier League results better than the published model? '
  || 'Walk-forward in 7-day steps on the 730 days before each step, as production. Attack, defence and home advantage by weighted Poisson '
  || 'likelihood on y (production bounds; clubs with under 10 matches in the window left out); rho fitted on actual goals with those rates fixed; '
  || 'home/draw/away from the production Dixon-Coles formula. Grid w {0, 0.25, 0.5, 0.75, 1} x h {60, 90, 180, 365} days x p {1, 0.5}: 40 variants; '
  || 'the variant with the lowest tuning log loss is carried forward.',
  'The published point-in-time forecasts (match_predictions with their fit''s rho; dc_v1_1, exist from 2023/24). Also reported: the lab copy of '
  || 'production (w 0, h 180, p 1) and the Avg closing market (basic de-vig, the F0 benchmark).',
  'Mean log loss of home/draw/away over Premier League matches with a closing line; secondary 3-way Brier. Paired differences with standard '
  || 'errors clustered by forecast week.',
  'Adopt the chosen variant iff (1) on the holdout it beats the published forecasts on BOTH mean log loss AND Brier, (2) its holdout log-loss '
  || 'difference against the published forecasts has t <= -2, and (3) on validation its log loss is below the lab copy of production. Holdout '
  || 'scored once. If adopted: fit_dixon_coles.py takes the chosen w, h and p for the Premier League (match pages, fixture difficulty, the '
  || 'projected table''s Model column); other leagues only after their own test.',
  array[2019, 2020, 2021, 2022, 2023],
  array[2024],
  array[2025, 2026],
  'Seasons by start year (Model Lab protocol of 28 Sep): tuning 2019/20-2023/24 (season ids 6-10), validation 2024/25 (11), sealed holdout '
  || '2025/26 + 2026/27 matches played to 29 Nov 2026 (12, 13; 500 matches). Shots on target from football-data.co.uk in public.matches, '
  || 'complete for every Premier League match from 2017/18 (one 2021/22 match missing, skipped). Disclosures: (1) shrink_halflife_v1 (Sep 2026), '
  || 'goals only, was scored on 2023/24-2025/26 and seen: half-life 90 days was worse than 180 (log loss 0.9923 v 0.9847) and 365 slightly '
  || 'better (0.9841); that is why M1 adds shots on target rather than only shortening the half-life, and it includes 2025/26, a holdout season '
  || 'here. (2) Before registration, Spurs'' and Fulham''s 2026/27 results and xG, and the model''s and market''s Spurs v Fulham forecast for '
  || '3 Dec, were looked at. No M1 variant had been run on any season. xG exists only for 2026/27, so it is not used.'
)
on conflict (experiment_id) do nothing;
