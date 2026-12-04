-- Model Lab: conclusion of L2_own_keep_rate (registered 20261202140000,
-- scored once on the 2026/27 GW12-13 holdout on 4 Dec 2026 by the Model Lab
-- job l2, run 47293878408, code ed60a00). Failed the registered rule: no
-- production change. Safe to re-run.
update public.lab_experiments
   set status = 'failed',
       concluded_at = now(),
       conclusion = 'Failed; no production change. Chosen on tuning (GW2-8): r 0.86, m 8, r_max 0.95 (with L1''s r_gk 0.98, e 0.7, c 1.0, a 0.15). '
         || 'Holdout GW12-13, 1,349 players in the published pre-deadline snapshot, 40 sides: L2 Brier 0.0975 / log loss 0.3085 / 350 of 440 starters right; '
         || 'published model (L1 in production) 0.1015 / 0.3219 / 352; L1 recomputed with r 0.88 0.1025 / 0.3242 / 350. '
         || 'Paired Brier L2 minus published -0.0040 (se 0.0012, t -3.3); L2 minus L1 -0.0049 (se 0.0011, t -4.5). '
         || 'Rule: (1) Brier and log loss both better: yes; (2) starters right at least the published model''s: no (350 v 352). '
         || 'Validation GW9-11 (reported, not decisive): L2 0.0769 / 0.2578 / 558 of 660; published 0.0961 / 0.3085 / 532; L1 recomputed 0.0788 / 0.2665 / 558. '
         || 'Reading: L2 gives better probabilities (sharper for players who always keep their place, e.g. 10 of 10 kept -> 0.938 v 0.88) but does not '
         || 'change who is picked in the XI, so it cannot gain starters; the 2-starter gap comes from tie-breaks among players L1 also had at 0.88.'
 where experiment_id = 'L2_own_keep_rate' and concluded_at is null;
