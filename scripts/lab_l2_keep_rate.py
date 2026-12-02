"""
Model Lab experiment L2_own_keep_rate (registered 2 Dec 2026, migration
20261202140000, before any scoring): L1 with each player's own chance of
keeping his place instead of one 88% for everyone.

Chris, 2 Dec 2026 (on every regular starter showing 88% for GW14): "Yes check
on model data and continue with recommendations".

L1 (production since 24 Nov, scripts/lab_l1_last_xi.py) gives everyone who
started the side's last league game the same keep probability r = 0.88
(keepers 0.98). L2 changes only that step: a player's keep rate is his own
record this season, shrunk towards the pooled rate:

    r_i = (k_i + m * r) / (n_i + m), capped at r_max

  n_i = earlier gameweeks (before this one) where he started the side's
        previous league game and was fit (FPL chance >= 75% at the deadline);
  k_i = how many of those he started again.
Keepers keep r_gk (L1's 0.98) and their own record does not apply. Everything
else is L1's registered code and parameters (e 0.7, c 1.0, a 0.15, r_gk 0.98).
Three parameters: r (pooled), m (prior strength), r_max, chosen on tuning by
Brier from a 60-point grid.

Splits (2026/27 gameweeks): tuning GW2-8, validation GW9-11 (GW11 was L1's
holdout, so only reported here), holdout GW12-13 (scored once,
--open-holdout; refuses until every GW13 side has 11 starts).

Adopt iff, on the holdout, over every player in the published pre-deadline
snapshot whose side played once that gameweek (the published model there IS
L1 in production): (1) L2 beats it on BOTH Brier and log loss, AND (2) L2's
predicted XIs get at least as many starters right.

  python scripts/lab_l2_keep_rate.py [--open-holdout] [--cache DIR] [--no-write]
"""
from __future__ import annotations

import argparse
import itertools
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(__file__))
import lab_x1_start_model as x1  # noqa: E402
from lab_l1_last_xi import CAP, add_context  # noqa: E402

EXPERIMENT = "L2_own_keep_rate"
SPLITS = {"tuning": (2, 8), "validation": (9, 11), "holdout": (12, 13)}
L1_FIXED = {"r_gk": 0.98, "e": 0.7, "c": 1.0, "a": 0.15}
L1_PRODUCTION = {"r": 0.88, **L1_FIXED}
GRID = {"r": [0.86, 0.88, 0.90], "m": [2, 4, 8, 16, 32], "r_max": [0.95, 0.97, 0.98, 0.99]}
FIT = 0.75


def add_history(rows: list[dict]) -> None:
    """Each row's own keep record from EARLIER gameweeks only: n (fit, started
    the previous league game) and k (started this one too)."""
    by_player = defaultdict(list)
    for r in rows:
        by_player[r["pid"]].append(r)
    for rs in by_player.values():
        rs.sort(key=lambda r: r["gw"])
        for r in rs:
            past = [q for q in rs if q["gw"] < r["gw"] and q["started_last"] > 0 and q["chance"] >= FIT]
            r["keep_n"] = len(past)
            r["keep_k"] = sum(1 for q in past if q["y"] > 0)


def keep_rate(r: dict, prm: dict) -> float:
    if r["pos"] == "GK":
        return prm["r_gk"]
    own = (r["keep_k"] + prm["m"] * prm["r"]) / (r["keep_n"] + prm["m"])
    return min(prm["r_max"], own)


def predict(rows: list[dict], prm: dict, own: bool = True) -> dict[tuple[int, int], float]:
    """L1's predict_l1 with the keep step per player (own=True) or pooled (own=False: L1 itself)."""
    by_side: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for r in rows:
        by_side[(r["fid"], r["team"])].append(r)
    out = {}
    for side in by_side.values():
        keep, vac = {}, defaultdict(float)
        last_xi = [r for r in side if r["started_last"] > 0]
        for r in last_xi:
            k = keep_rate(r, prm) if own else (prm["r_gk"] if r["pos"] == "GK" else prm["r"])
            k *= r["chance"]
            if r["last_min"] < 60 and r["chance"] >= 1.0:
                k *= prm["e"]
            if r["cup_midweek"] > 0:
                k *= prm["c"]
            keep[r["pid"]] = k
            vac[r["pos"]] += 1 - k
        missing = 11 - len(last_xi)
        if missing > 0:
            if not any(r["pos"] == "GK" for r in last_xi):
                vac["GK"] += 1
                missing -= 1
            vac["OUT"] += max(0, missing)
        cands = [r for r in side if r["started_last"] == 0]
        w = {r["pid"]: r["chance"] * (r["start_rate5"] + prm["a"]) for r in cands}
        p = {r["pid"]: 0.0 for r in cands}
        spill = vac.pop("OUT", 0.0)
        for pos_, v in vac.items():
            group = [r for r in cands if r["pos"] == pos_]
            tot = sum(w[r["pid"]] for r in group)
            if tot <= 0:
                if pos_ != "GK":
                    spill += v
                continue
            for r in group:
                p[r["pid"]] += v * w[r["pid"]] / tot
        for r in cands:
            if p[r["pid"]] > CAP:
                spill += p[r["pid"]] - CAP
                p[r["pid"]] = CAP
        if spill > 1e-9:
            pool = [r for r in cands if r["pos"] != "GK" and p[r["pid"]] < CAP]
            tot = sum(w[r["pid"]] for r in pool)
            if tot > 0:
                for r in pool:
                    p[r["pid"]] = min(CAP, p[r["pid"]] + spill * w[r["pid"]] / tot)
        for r in side:
            v = keep.get(r["pid"], p.get(r["pid"], 0.0))
            out[(r["pid"], r["fid"])] = min(0.99, max(0.005, v))
    return out


def tune(rows: list[dict]) -> tuple[dict, list]:
    results = []
    for combo in itertools.product(*GRID.values()):
        prm = {**L1_FIXED, **dict(zip(GRID, combo))}
        pred = predict(rows, prm)
        m = x1.brier_ll([(pred[(r["pid"], r["fid"])], r["y"]) for r in rows])
        results.append((m["brier"], m["log_loss"], prm))
    results.sort(key=lambda t: (t[0], t[1]))
    return results[0][2], results[:5]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--open-holdout", action="store_true")
    ap.add_argument("--cache", default="/tmp/l2_cache")
    ap.add_argument("--no-write", action="store_true")
    args = ap.parse_args()

    data = x1.load_data(args.cache)
    rows = [r for r in x1.build_rows(data) if r["single"] and r["n_past"] > 0]
    add_context(rows, data)
    add_history(rows)
    last_gw = SPLITS["holdout"][1] if args.open_holdout else SPLITS["validation"][1]
    for g in range(2, last_gw + 1):
        starts = sum(r["y"] for r in rows if r["gw"] == g)
        sides = len({(r["fid"], r["team"]) for r in rows if r["gw"] == g})
        if starts != 11 * sides:
            sys.exit(f"GW{g}: {starts} starts for {sides} sides; line-ups incomplete, not scoring")
    splits = ["tuning", "validation"] + (["holdout"] if args.open_holdout else [])
    in_split = {s: [r for r in rows if SPLITS[s][0] <= r["gw"] <= SPLITS[s][1]] for s in SPLITS}
    print("split sizes", {s: len(v) for s, v in in_split.items()})

    prm, top5 = tune(in_split["tuning"])
    print("chosen", prm, "top5 on tuning (brier, log loss):", [(b, l, p) for b, l, p in top5])

    pub: dict[tuple[int, str, int], tuple[str, float]] = {}
    for p in data["published"]:
        if p["start_probability"] == "":
            continue
        k = (int(p["fpl_event_id"]), p["fixture_id"], int(p["fpl_player_id"]))
        if k not in pub or p["snapshot_at"] > pub[k][0]:
            pub[k] = (p["snapshot_at"], float(p["start_probability"]))

    code_ref = os.environ.get("GITHUB_SHA", "local")
    summary = {"params": prm, "grid": GRID, "l1_production": L1_PRODUCTION, "top5_tuning": [[b, l, p] for b, l, p in top5], "splits": {}}
    scorings = []
    for split in splits:
        rs = in_split[split]
        l2 = predict(rs, prm)
        l1 = predict(rs, L1_PRODUCTION, own=False)
        with_pub = [r for r in rs if (r["gw"], r["canon"], r["pid"]) in pub] if split != "tuning" else []
        cur = {(r["pid"], r["fid"]): pub[(r["gw"], r["canon"], r["pid"])][1] for r in with_pub}
        scored = with_pub if (split != "tuning" and with_pub) else rs
        res = {"L2 (registered)": x1.evaluate(scored, l2), "L1 recomputed (r 0.88 for all)": x1.evaluate(scored, l1)}
        if with_pub:
            res["published model (L1 in production from GW12)"] = x1.evaluate(scored, cur)
        verdict = {"paired_brier_l2_minus_l1": x1.paired_brier(scored, l2, l1)}
        if with_pub:
            a, c = res["L2 (registered)"], res["published model (L1 in production from GW12)"]
            verdict |= {"paired_brier_l2_minus_published": x1.paired_brier(scored, l2, cur),
                        "beats_published_on_both": a["brier"] < c["brier"] and a["log_loss"] < c["log_loss"],
                        "starters_margin_over_published": a["starters_right"] - c["starters_right"]}
            verdict["passes_rule"] = verdict["beats_published_on_both"] and verdict["starters_margin_over_published"] >= 0
        # The examples Chris asked about: regular starters' keep chances.
        if split == (splits[-1]):
            sample = sorted((r for r in rs if r["started_last"] > 0 and r["pos"] != "GK" and r["keep_n"] >= 6),
                            key=lambda r: -r["keep_k"] / max(1, r["keep_n"]))[:8]
            verdict["examples_most_reliable"] = [{"pid": r["pid"], "gw": r["gw"], "kept": f"{r['keep_k']}/{r['keep_n']}",
                                                  "l2": round(l2[(r["pid"], r["fid"])], 3), "l1": round(l1[(r["pid"], r["fid"])], 3)} for r in sample]
        summary["splits"][split] = {"gws": SPLITS[split], "results": res, **verdict}
        print(split, json.dumps(summary["splits"][split], default=str))
        for label, m in res.items():
            scorings.append({"experiment_id": EXPERIMENT, "split": split, "variant": label, "n_matches": m["n"],
                             "metrics": m | ({"params": prm} | {k: v for k, v in verdict.items() if k != "examples_most_reliable"} if label.startswith("L2") else {}),
                             "code_ref": code_ref})
    if args.open_holdout:
        summary["adopt"] = summary["splits"]["holdout"].get("passes_rule", False)
        print("PASS: ADOPT" if summary["adopt"] else "FAIL: DO NOT ADOPT")
    if args.no_write:
        return
    from supabase import create_client
    sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    for row in sorted(scorings, key=lambda r: r["split"] == "holdout"):
        sb.table("lab_scorings").insert(row).execute()
    n_variants = 1
    for v in GRID.values():
        n_variants *= len(v)
    sb.table("lab_experiments").update({"variants_tried": n_variants, "status": "holdout_opened" if args.open_holdout else "validated"}) \
        .eq("experiment_id", EXPERIMENT).execute()
    sb.table("analysis_results").insert({"analysis_id": "lab_l2_keep_rate", "code_ref": code_ref, "result": summary}).execute()
    print("Saved lab_scorings and analysis_results lab_l2_keep_rate")


if __name__ == "__main__":
    main()
