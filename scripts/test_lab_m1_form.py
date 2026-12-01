# Tests for scripts/lab_m1_form.py on synthetic matches (no database).
import os
import sys
from datetime import date, timedelta

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import lab_m1_form as m1  # noqa: E402
import model_experiment as me  # noqa: E402


def synthetic(n_days=700, seed=1):
    rng = np.random.default_rng(seed)
    teams = list(range(1, 13))
    att = {t: rng.normal(0, 0.3) for t in teams}
    dfn = {t: rng.normal(0, 0.3) for t in teams}
    out, mid, d0 = [], 1, date(2024, 1, 1)
    for day in range(0, n_days, 4):
        order = rng.permutation(teams)
        for i in range(0, len(order), 2):
            h, a = int(order[i]), int(order[i + 1])
            lh, la = np.exp(0.25 + att[h] - dfn[a]), np.exp(att[a] - dfn[h])
            hg, ag = int(rng.poisson(lh)), int(rng.poisson(la))
            out.append({"id": mid, "d": d0 + timedelta(days=day), "s": 1 if day < 350 else 2, "h": h, "a": a,
                        "hg": hg, "ag": ag, "hs": hg + int(rng.poisson(2.5 * lh)), "as": ag + int(rng.poisson(2.5 * la))})
            mid += 1
    return out


def test_gradient_is_exact():
    rng = np.random.default_rng(0)
    n, k = 5, 40
    hi, ai = rng.integers(0, n, k), rng.integers(0, n, k)
    yh, ya, wt = rng.uniform(0, 3, k), rng.uniform(0, 3, k), rng.uniform(0.1, 1, k)
    x = rng.normal(0, 0.2, 2 * n + 1)
    f, g = m1.rates_objective(x, hi, ai, yh, ya, wt, n)
    num = np.array([(m1.rates_objective(x + e, hi, ai, yh, ya, wt, n)[0] - m1.rates_objective(x - e, hi, ai, yh, ya, wt, n)[0]) / 2e-6
                    for e in np.eye(len(x)) * 1e-6])
    assert np.allclose(g, num, atol=1e-4)


def test_goals_only_variant_matches_the_production_style_fit():
    ms = synthetic()
    as_of = ms[-1]["d"]
    a = m1.fit(ms, as_of, 2, (0.0, 180.0, 1.0))
    b = me.fit(ms, as_of, 180.0, 0.0)
    assert a and b
    for h, aw in ((1, 2), (3, 4), (5, 6), (7, 8)):
        pa = m1.probs_1x2(np.exp(a[3] + a[1][a[0][h]] - a[2][a[0][aw]]), np.exp(a[1][a[0][aw]] - a[2][a[0][h]]), a[4])
        pb = m1.probs_1x2(np.exp(b[3] + b[1][b[0][h]] - b[2][b[0][aw]]), np.exp(b[1][b[0][aw]] - b[2][b[0][h]]), b[4])
        assert max(abs(x - y) for x, y in zip(pa, pb)) < 0.01


def test_shots_on_target_target_keeps_the_scoring_level():
    ms = synthetic()
    as_of = ms[-1]["d"]
    f = m1.fit(ms, as_of, 2, (1.0, 10000.0, 1.0))  # w = 1, no decay
    idx, att, dfn, ha, _ = f
    pred = sum(np.exp(ha + att[idx[m["h"]]] - dfn[idx[m["a"]]]) + np.exp(att[idx[m["a"]]] - dfn[idx[m["h"]]]) for m in ms)
    goals = sum(m["hg"] + m["ag"] for m in ms)
    assert abs(pred / goals - 1) < 0.02


def test_previous_season_weight_and_probabilities():
    ms = synthetic()
    as_of = ms[-1]["d"]
    a = m1.fit(ms, as_of, 2, (0.5, 90.0, 0.5))
    assert a is not None
    p = m1.probs_1x2(1.4, 1.1, -0.05)
    assert abs(sum(p) - 1) < 1e-9 and p[0] > p[2]


def test_changed_teams_flags_a_big_swing():
    ms = []
    d = date(2024, 8, 1)
    mid = 1
    for s in (12, 13):
        for k in range(19 if s == 12 else 8):
            win = (s == 13)  # team 1 lost every game last season, wins every game this season
            ms.append({"id": mid, "d": d, "s": s, "h": 1, "a": 2 + k % 5, "hg": 2 if win else 0, "ag": 0 if win else 2, "hs": 5, "as": 2})
            mid += 1
            d += timedelta(days=7)
    flagged = m1.changed_teams(ms, ms)
    assert flagged and all(m["s"] == 13 for m in flagged)


def test_production_fit_reproduces_the_lab_variant():
    import fit_dixon_coles as fdc
    ms = t_ms = synthetic()
    as_of = ms[-1]["d"]
    lab = m1.fit(ms, as_of, 2, (0.5, 180.0, 1.0))
    idx = lab[0]
    keep = [m for m in t_ms if m["h"] in idx and m["a"] in idx]
    hi = np.array([idx[m["h"]] for m in keep]); ai = np.array([idx[m["a"]] for m in keep])
    hg = np.array([m["hg"] for m in keep], float); ag = np.array([m["ag"] for m in keep], float)
    hs = np.array([m["hs"] for m in keep], float); as_ = np.array([m["as"] for m in keep], float)
    wt = 0.5 ** (np.array([(as_of - m["d"]).days for m in keep], float) / 180.0)
    x, ok, _, kappa = fdc.fit_sot_blend(hi, ai, hg, ag, hs, as_, wt, len(idx), 0.5)
    assert ok and kappa > 0
    n = len(idx)
    att, dfn = x[:n] - x[:n].mean(), x[n:2 * n] - x[:n].mean()
    assert np.allclose(att, lab[1], atol=1e-4) and np.allclose(dfn, lab[2], atol=1e-4)
    assert abs(x[2 * n] - lab[3]) < 1e-4 and abs(x[2 * n + 1] - lab[4]) < 1e-3
