-- ============================================================================
-- Model Lab M1_form_sot PASSED (1 Dec 2026): the Premier League fit now rates
-- teams on a 50/50 blend of goals and shots on target (dc_sot_v1). Chris, 1
-- Dec: "The last 2 seasons just isn't the right way to do this. They started
-- the season badly but now seem strong." / "Yes continue with
-- recommendations" (the registered rule says a pass switches the Premier
-- League fit). Code: scripts/fit_dixon_coles.py SOT_BLEND. Safe to re-run.
-- ============================================================================

-- 1. The new fit version (model_fit_runs.model_version references it).
insert into public.model_versions (version, component, description, params, introduced_at)
values ('dc_sot_v1', 'fit',
  'Dixon-Coles for the Premier League rated on y = 0.5 x goals + 0.5 x kappa x shots on target (kappa = the window''s weighted goals per shot on target): attack, defence and home advantage by weighted Poisson likelihood on y, then rho on the actual goals with those rates fixed. Same window, half-life, bounds, gates and prediction formula as dc_v1_1. Model Lab M1_form_sot.',
  '{"window_days": 730, "half_life_days": 180, "sot_blend": 0.5, "earlier_season_weight": 1, "min_matches_for_direct_fit": 10, "leagues": ["E0"]}'::jsonb,
  '2026-12-01')
on conflict (version) do nothing;

-- 2. Change log.
insert into public.model_change_log (changed_at, area, title, reason, detail, before_metrics, after_metrics, version_from, version_to, reference)
select '2026-12-01', 'fit', 'Premier League ratings from goals + shots on target (dc_sot_v1)',
  'The goals-only fit is slow to see a club whose form has changed (Spurs v Fulham, 3 Dec: model 39% Spurs win, market 52%). September''s test showed weighting recent goals more made forecasts worse; shots on target are a steadier measure.',
  'Holdout 2025/26 + 2026/27 to 29 Nov, 461 matches. Tuning chose w 0.5, half-life 180, earlier seasons at full weight (top tuning variants all w 0.5-0.75). Clubs whose points per game moved 0.4+ from last season (179 matches): 1.0277 v published 1.0453, market 1.0348. Other leagues keep dc_v1_1 until tested.',
  '{"holdout_log_loss": 1.03349, "holdout_brier": 0.62104, "validation_log_loss": 0.97592, "tuning_log_loss_lab_copy": 0.97863}'::jsonb,
  '{"holdout_log_loss": 1.02395, "holdout_brier": 0.61431, "holdout_log_loss_t": -2.11, "holdout_brier_t": -2.08, "validation_log_loss": 0.97464, "tuning_log_loss": 0.97156, "market_holdout_log_loss": 1.01423}'::jsonb,
  'dc_v1_1', 'dc_sot_v1', 'lab_experiments M1_form_sot; analysis_results lab_m1_form'
where not exists (select 1 from public.model_change_log where version_to = 'dc_sot_v1');

-- 3. The experiment's conclusion.
update public.lab_experiments
   set status = 'passed', variants_tried = 40, concluded_at = coalesce(concluded_at, now()),
       conclusion = 'PASSED and ADOPTED (1 Dec 2026). Chosen on tuning 2019/20-2023/24: w 0.5 (half goals, half shots on target), half-life 180 days, '
         || 'earlier seasons at full weight (tuning log loss 0.97156 v lab production copy 0.97863, t -2.74). Validation 2024/25 (370): 0.97464 v published '
         || '0.97592 (Brier 0.58102 v 0.58308). Holdout 2025/26 + 2026/27 to 29 Nov (461): log loss 1.02395 v published 1.03349 (t -2.11), Brier 0.61431 v '
         || '0.62104 (t -2.08); market 1.01423. All three rules met. Clubs whose form moved 0.4+ points per game from last season: 1.0277 v published 1.0453 '
         || '(market 1.0348). Spurs v Fulham (3 Dec) as at 1 Dec: 1.25 v 0.97 goals, 42% / 30% / 28% (was 39% / 31% / 31%; market 52%). Production: '
         || 'fit_dixon_coles.py SOT_BLEND E0 = 0.5 (dc_sot_v1); other leagues unchanged until their own test.'
 where experiment_id = 'M1_form_sot' and status <> 'passed';
