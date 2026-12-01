#!/usr/bin/env python3
# ============================================================================
# scripts/lab_m1_form.py
#
# Experiment M1_form_sot (registered in lab_experiments before this ran).
# Chris, 1 Dec 2026, on Spurs v Fulham (model 39% Spurs win, market 52%):
# "The last 2 seasons just isn't the right way to do this. They started the
# season badly but now seem strong."
#
# September's shrink_halflife_v1 showed that weighting recent GOALS more
# (half-life 90 days) made Premier League forecasts worse: goals are too
# noisy. M1 rates teams on a blend of goals and shots on target (a steadier
# measure of how well a team plays, available for every match since 2017),
# then varies how fast old matches fade and how much previous seasons count:
#
#   y = (1 - w) * goals + w * kappa * shots_on_target
#   kappa = goals per shot on target in the (weighted) window
#   match weight = 0.5 ** (days ago / h) * (p if from an earlier season)
#
# Fit, as at each 7-day step on the 730 days before it (as production):
#   1. attack, defence, home advantage: weighted Poisson likelihood on y
#      (real-valued y is fine for the Poisson score), exact gradient, the
#      production bounds; clubs with < 10 matches in the window left out.
#   2. rho: the Dixon-Coles low-score correction fitted on the actual goals
#      with those rates fixed.
# Same prediction formula as production (lambda_home = exp(ha + att_h - def_a),
# lambda_away = exp(att_a - def_h), Dixon-Coles tau), so a passing variant can
# go into fit_dixon_coles.py without changing anything downstream.
#
# Grid: w {0, .25, .5, .75, 1} x h {60, 90, 180, 365} x p {1, .5} = 40.
# w0 h180 p1 is the lab copy of production (dc_v1_1).
#
# Splits (Model Lab protocol, 28 Sep): tuning 2019/20-2023/24, validation
# 2024/25, sealed holdout 2025/26 + 2026/27 to 29 Nov 2026, opened once.
# Benchmark: the published point-in-time forecasts (match_predictions, from
# 2023/24) with their fit's rho; the Avg closing market for reference.
# Chosen variant: lowest tuning log loss.
#
#   python scripts/lab_m1_form.py                # tuning + validation
#   python scripts/lab_m1_form.py --open-holdout # the one holdout look
# Writes lab_scorings (M1_form_sot) and analysis_results (lab_m1_form).
# ============================================================================

import argparse
import itertools
import json
import os
import sys
from collections import defaultdict
from datetime import date, timedelta

import numpy as np
from scipy.optimize import minimize, minimize_scalar
from scipy.special import gammaln

sys.path.insert(0, os.path.dirname(__file__))
from fit_dixon_coles import HOME_ADV_BOUNDS, MIN_MATCHES_FOR_DIRECT_FIT, RHO_BOUNDS, STRENGTH_BOUNDS, WINDOW_DAYS  # noqa: E402

EXPERIMENT = "M1_form_sot"
LEAGUE_ID = 1  # Premier League (E0)
SEASONS = {"tuning": [6, 7, 8, 9, 10], "validation": [11], "holdout": [12, 13]}
HOLDOUT_END = date(2026, 11, 29)
GRID = {"w": [0.0, 0.25, 0.5, 0.75, 1.0], "h": [60.0, 90.0, 180.0, 365.0], "p": [1.0, 0.5]}
BASELINE = (0.0, 180.0, 1.0)
STEP_DAYS = 7
MAX_GOALS = 10
EPS = 1e-12


def vkey(v):
    return f"w{v[0]:g}_h{int(v[1])}_p{v[2]:g}"


# ---------------------------------------------------------------- model
def rates_objective(params, hi, ai, yh, ya, wt, n):
    att, dfn, ha = params[:n], params[n:2 * n], params[2 * n]
    eh = ha + att[hi] - dfn[ai]
    ea = att[ai] - dfn[hi]
    lh, la = np.exp(eh), np.exp(ea)
    nll = -np.sum(wt * (yh * eh - lh + ya * ea - la))
    gh, ga = wt * (yh - lh), wt * (ya - la)
    g_att = np.bincount(hi, gh, n) + np.bincount(ai, ga, n)
    g_def = -np.bincount(ai, gh, n) - np.bincount(hi, ga, n)
    return nll, -np.concatenate([g_att, g_def, [gh.sum()]])


def tau(hg, ag, lh, la, rho):
    t = np.ones_like(lh)
    m = (hg == 0) & (ag == 0); t[m] = 1 - lh[m] * la[m] * rho
    m = (hg == 0) & (ag == 1); t[m] = 1 + lh[m] * rho
    m = (hg == 1) & (ag == 0); t[m] = 1 + la[m] * rho
    m = (hg == 1) & (ag == 1); t[m] = 1 - rho
    return np.clip(t, 1e-10, None)


def fit(win, as_of, season_now, v):
    """win: matches in the 730 days to as_of. Returns (idx, att, dfn, ha, rho) or None."""
    w, h, p = v
    counts = defaultdict(int)
    for m in win:
        counts[m["h"]] += 1
        counts[m["a"]] += 1
    teams = sorted(t for t, c in counts.items() if c >= MIN_MATCHES_FOR_DIRECT_FIT)
    ok = set(teams)
    win = [m for m in win if m["h"] in ok and m["a"] in ok]
    if len(win) < 50 or len(teams) < 4:
        return None
    idx = {t: i for i, t in enumerate(teams)}
    n = len(teams)
    hi = np.array([idx[m["h"]] for m in win]); ai = np.array([idx[m["a"]] for m in win])
    hg = np.array([m["hg"] for m in win], float); ag = np.array([m["ag"] for m in win], float)
    hs = np.array([m["hs"] for m in win], float); as_ = np.array([m["as"] for m in win], float)
    days = np.array([(as_of - m["d"]).days for m in win], float)
    older = np.array([m["s"] != season_now for m in win])
    wt = 0.5 ** (days / h) * np.where(older, p, 1.0)
    kappa = float(np.sum(wt * (hg + ag)) / max(np.sum(wt * (hs + as_)), EPS))
    yh = (1 - w) * hg + w * kappa * hs
    ya = (1 - w) * ag + w * kappa * as_
    x0 = np.concatenate([np.zeros(2 * n), [0.25]])
    bounds = [STRENGTH_BOUNDS] * (2 * n) + [HOME_ADV_BOUNDS]
    res = minimize(rates_objective, x0, args=(hi, ai, yh, ya, wt, n), jac=True, method="L-BFGS-B",
                   bounds=bounds, options={"maxiter": 5000, "ftol": 1e-12})
    att, dfn, ha = res.x[:n].copy(), res.x[n:2 * n].copy(), float(res.x[2 * n])
    shift = -att.mean()
    att, dfn = att + shift, dfn + shift
    lh = np.exp(ha + att[hi] - dfn[ai]); la = np.exp(att[ai] - dfn[hi])
    r = minimize_scalar(lambda rho: -np.sum(wt * np.log(tau(hg, ag, lh, la, rho))), bounds=RHO_BOUNDS, method="bounded")
    return idx, att, dfn, ha, float(r.x)


def probs_1x2(lh, la, rho):
    g = np.arange(MAX_GOALS + 1)
    ph = np.exp(g * np.log(lh) - lh - gammaln(g + 1))
    pa = np.exp(g * np.log(la) - la - gammaln(g + 1))
    grid = np.outer(ph, pa)
    grid[0, 0] *= 1 - lh * la * rho
    grid[0, 1] *= 1 + lh * rho
    grid[1, 0] *= 1 + la * rho
    grid[1, 1] *= 1 - rho
    grid /= grid.sum()
    return float(np.tril(grid, -1).sum()), float(np.trace(grid)), float(np.triu(grid, 1).sum())


# ---------------------------------------------------------------- data
def fetch_all(sb, table, cols, **eq):
    out, start = [], 0
    while True:
        q = sb.table(table).select(cols)
        for k, v in eq.items():
            q = q.eq(k, v)
        rows = q.order(cols.split(",")[0].strip()).range(start, start + 999).execute().data or []
        out += rows
        if len(rows) < 1000:
            return out
        start += 1000


def load(sb):
    raw = fetch_all(sb, "matches", "match_id, match_date, season_id, home_team_id, away_team_id, full_time_home_goals, "
                    "full_time_away_goals, home_shots_on_target, away_shots_on_target", league_id=LEAGUE_ID)
    matches = []
    for r in raw:
        if r["full_time_home_goals"] is None or r["home_shots_on_target"] is None or r["away_shots_on_target"] is None:
            continue
        matches.append({"id": r["match_id"], "d": date.fromisoformat(r["match_date"][:10]), "s": r["season_id"],
                        "h": r["home_team_id"], "a": r["away_team_id"], "hg": r["full_time_home_goals"],
                        "ag": r["full_time_away_goals"], "hs": r["home_shots_on_target"], "as": r["away_shots_on_target"]})
    matches.sort(key=lambda m: (m["d"], m["id"]))
    rho = {r["fit_run_id"]: r["rho"] for r in fetch_all(sb, "model_fit_runs", "fit_run_id, rho", league_id=LEAGUE_ID)}
    pub = {}
    ids = {m["id"] for m in matches}
    for r in fetch_all(sb, "match_predictions", "match_id, fit_run_id, predicted_home_goals, predicted_away_goals"):
        if r["match_id"] in ids and r["fit_run_id"] in rho and r["predicted_home_goals"]:
            pub[r["match_id"]] = probs_1x2(float(r["predicted_home_goals"]), float(r["predicted_away_goals"]), float(rho[r["fit_run_id"]]))
    mkt = {r["match_id"]: (float(r["p_home"]), float(r["p_draw"]), float(r["p_away"]))
           for r in fetch_all(sb, "market_closing_lines", "match_id, p_home, p_draw, p_away", league_id=LEAGUE_ID)
           if r["p_home"] is not None}
    return matches, pub, mkt


# ---------------------------------------------------------------- walk-forward
def forecasts(matches, seasons, variants, end=None):
    """{variant: {match_id: (probs, as_of)}} for every match in seasons (to end) both clubs can be fitted for."""
    out = {vkey(v): {} for v in variants}
    for sid in seasons:
        season = [m for m in matches if m["s"] == sid and (end is None or m["d"] <= end)]
        if not season:
            continue
        d, last = season[0]["d"] - timedelta(days=1), season[-1]["d"]
        while d < last:
            nxt = [m for m in season if d < m["d"] <= d + timedelta(days=STEP_DAYS)]
            if nxt:
                win = [m for m in matches if d - timedelta(days=WINDOW_DAYS) <= m["d"] <= d]
                for v in variants:
                    f = fit(win, d, sid, v)
                    if f is None:
                        continue
                    idx, att, dfn, ha, rho = f
                    for m in nxt:
                        if m["h"] in idx and m["a"] in idx:
                            lh = float(np.exp(ha + att[idx[m["h"]]] - dfn[idx[m["a"]]]))
                            la = float(np.exp(att[idx[m["a"]]] - dfn[idx[m["h"]]]))
                            out[vkey(v)][m["id"]] = (probs_1x2(lh, la, rho), d)
            d += timedelta(days=STEP_DAYS)
        print(f"season {sid}: done", flush=True)
    return out


def outcome(m):
    return 0 if m["hg"] > m["ag"] else 1 if m["hg"] == m["ag"] else 2


def match_scores(p, o):
    ll = -np.log(max(p[o], EPS))
    br = sum((p[k] - (1.0 if k == o else 0.0)) ** 2 for k in range(3))
    return ll, br


def evaluate(ms, probs):
    ll, br = zip(*(match_scores(probs[m["id"]], outcome(m)) for m in ms))
    return {"n": len(ms), "log_loss": round(float(np.mean(ll)), 5), "brier": round(float(np.mean(br)), 5)}


def paired(ms, pa, pb, weeks):
    """Mean of (a - b) in log loss and Brier, standard errors clustered by forecast week."""
    out = {}
    for j, name in ((0, "log_loss"), (1, "brier")):
        d = np.array([match_scores(pa[m["id"]], outcome(m))[j] - match_scores(pb[m["id"]], outcome(m))[j] for m in ms])
        cl = defaultdict(float)
        for m, x in zip(ms, d):
            cl[weeks[m["id"]]] += x
        se = float(np.sqrt(sum(v * v for v in cl.values())) / len(d))
        out[name] = {"diff": round(float(d.mean()), 5), "se": round(se, 5), "t": round(float(d.mean()) / se, 2) if se > 0 else None}
    return out


def changed_teams(matches, ms, threshold=0.4, min_games=6):
    """Matches where either club's points per game this season (before the match, 6+ games) differs from its
    previous season's by threshold or more: the 'started badly, now strong' cases. Informational only."""
    ppg = defaultdict(lambda: [0, 0])  # (season, team) -> [points, games], filled in date order
    out = []
    want = {m["id"] for m in ms}
    for m in matches:
        if m["id"] in want:
            flag = False
            for t in (m["h"], m["a"]):
                cur, prev = ppg[(m["s"], t)], ppg[(prev_season(m["s"]), t)]
                if cur[1] >= min_games and prev[1] >= 19 and abs(cur[0] / cur[1] - prev[0] / prev[1]) >= threshold:
                    flag = True
            if flag:
                out.append(m)
        hp, ap = (3, 0) if m["hg"] > m["ag"] else (1, 1) if m["hg"] == m["ag"] else (0, 3)
        ppg[(m["s"], m["h"])][0] += hp; ppg[(m["s"], m["h"])][1] += 1
        ppg[(m["s"], m["a"])][0] += ap; ppg[(m["s"], m["a"])][1] += 1
    return out


SEASON_ORDER = list(range(4, 14))


def prev_season(s):
    i = SEASON_ORDER.index(s) if s in SEASON_ORDER else -1
    return SEASON_ORDER[i - 1] if i > 0 else -1


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--open-holdout", action="store_true")
    ap.add_argument("--no-write", action="store_true")
    args = ap.parse_args()

    from supabase import create_client
    sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    matches, pub, mkt = load(sb)
    print(f"{len(matches)} matches with shots on target; {len(pub)} published forecasts; {len(mkt)} closing lines")
    by_id = {m["id"]: m for m in matches}
    variants = list(itertools.product(GRID["w"], GRID["h"], GRID["p"]))

    # Tuning: every variant; chosen = lowest log loss on matches every variant forecast.
    tun = forecasts(matches, SEASONS["tuning"], variants)
    common = set.intersection(*(set(f) for f in tun.values()))
    ms_t = [by_id[i] for i in sorted(common) if i in mkt]
    table = sorted(((evaluate(ms_t, {i: tun[vkey(v)][i][0] for i in common})["log_loss"], vkey(v), v) for v in variants))
    chosen = table[0][2]
    print("tuning top 8:", [(ll, k) for ll, k, _ in table[:8]])
    print("chosen", vkey(chosen), "baseline", dict((k, ll) for ll, k, _ in table)[vkey(BASELINE)])

    code_ref = os.environ.get("GITHUB_SHA", "local")
    summary = {"grid": GRID, "chosen": vkey(chosen), "tuning_table": [[ll, k] for ll, k, _ in table], "splits": {}}
    scorings = []

    def score_split(split, fc, end=None):
        ids = set(fc[vkey(chosen)]) & set(fc[vkey(BASELINE)])
        ms = [by_id[i] for i in sorted(ids) if i in mkt and (end is None or by_id[i]["d"] <= end)]
        with_pub = [m for m in ms if m["id"] in pub]
        weeks = {m["id"]: fc[vkey(chosen)][m["id"]][1] for m in ms}
        ch = {i: fc[vkey(chosen)][i][0] for i in ids}
        bl = {i: fc[vkey(BASELINE)][i][0] for i in ids}
        res = {f"M1 chosen ({vkey(chosen)})": evaluate(ms, ch), "lab production copy (w0_h180_p1)": evaluate(ms, bl),
               "market (Avg closing)": evaluate(ms, mkt)}
        out = {"n": len(ms), "results": res, "chosen_minus_lab_production": paired(ms, ch, bl, weeks),
               "chosen_minus_market": paired(ms, ch, mkt, weeks)}
        if with_pub:
            out["n_with_published"] = len(with_pub)
            out["on_published_matches"] = {"M1 chosen": evaluate(with_pub, ch), "published": evaluate(with_pub, pub),
                                           "market": evaluate(with_pub, mkt)}
            out["chosen_minus_published"] = paired(with_pub, ch, pub, weeks)
            out["beats_published_on_both"] = (out["on_published_matches"]["M1 chosen"]["log_loss"] < out["on_published_matches"]["published"]["log_loss"]
                                              and out["on_published_matches"]["M1 chosen"]["brier"] < out["on_published_matches"]["published"]["brier"])
        chg = [m for m in changed_teams(matches, with_pub or ms)]
        if chg:
            ref = pub if with_pub else bl
            out["changed_teams"] = {"n": len(chg), "M1 chosen": evaluate(chg, ch), "reference": evaluate(chg, ref),
                                    "reference_is": "published" if with_pub else "lab production copy", "market": evaluate(chg, mkt)}
        summary["splits"][split] = out
        print(split, json.dumps(out, default=str), flush=True)
        for label, m in res.items():
            scorings.append({"experiment_id": EXPERIMENT, "split": split, "variant": label, "n_matches": m["n"],
                             "metrics": m | ({k: out[k] for k in out if k not in ("results",)} if label.startswith("M1") else {}),
                             "code_ref": code_ref})
        return out

    score_split("tuning", {k: tun[k] for k in (vkey(chosen), vkey(BASELINE))})
    val = forecasts(matches, SEASONS["validation"], [chosen, BASELINE])
    v_out = score_split("validation", val)

    if args.open_holdout:
        ho = forecasts(matches, SEASONS["holdout"], [chosen, BASELINE], end=HOLDOUT_END)
        h_out = score_split("holdout", ho, end=HOLDOUT_END)
        cp = h_out["chosen_minus_published"]["log_loss"]
        rule = {"holdout_beats_published_on_both": h_out["beats_published_on_both"],
                "holdout_log_loss_t_at_most_minus_2": cp["t"] is not None and cp["t"] <= -2.0,
                "validation_log_loss_better_than_lab_production": v_out["chosen_minus_lab_production"]["log_loss"]["diff"] < 0}
        summary["rule"] = rule
        summary["adopt"] = all(rule.values())
        print("RULE", rule, "PASS: ADOPT" if summary["adopt"] else "FAIL: DO NOT ADOPT")
        # For information: Spurs v Fulham (3 Dec 2026) from the chosen variant, as at 1 Dec.
        win = [m for m in matches if date(2026, 12, 1) - timedelta(days=WINDOW_DAYS) <= m["d"] <= date(2026, 12, 1)]
        f = fit(win, date(2026, 12, 1), 13, chosen)
        if f and 14 in f[0] and 32 in f[0]:
            idx, att, dfn, ha, rho = f
            lh = float(np.exp(ha + att[idx[14]] - dfn[idx[32]])); la = float(np.exp(att[idx[32]] - dfn[idx[14]]))
            summary["spurs_v_fulham_3_dec"] = {"home_goals": round(lh, 2), "away_goals": round(la, 2),
                                               "home_draw_away": [round(x, 3) for x in probs_1x2(lh, la, rho)]}
            print("Spurs v Fulham", summary["spurs_v_fulham_3_dec"])

    if args.no_write:
        return
    for row in sorted(scorings, key=lambda r: r["split"] == "holdout"):
        sb.table("lab_scorings").insert(row).execute()
    sb.table("lab_experiments").update({"variants_tried": len(variants), "status": "holdout_opened" if args.open_holdout else "validated"}) \
        .eq("experiment_id", EXPERIMENT).execute()
    sb.table("analysis_results").insert({"analysis_id": "lab_m1_form", "code_ref": code_ref, "result": summary}).execute()
    print("Saved lab_scorings and analysis_results lab_m1_form")


if __name__ == "__main__":
    main()
