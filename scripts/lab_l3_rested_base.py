"""
Model Lab experiment L3_rested_base (registered 5 Dec 2026, migration
20261205193000, before any scoring): after a short-turnaround league game,
start from the side's previous, rested XI.

Chris, 5 Dec 2026 (GW14: 74 of 99 starters right; about half the misses were
players who started the midweek GW13 game and went back to the bench, while
the rested regulars got 17-27%): "Ok continue with recommendations".

L1 (production since 24 Nov, scripts/lab_l1_last_xi.py) starts from the XI of
the side's last league game. L3 changes only which game that is:

  A league game is SHORT if it kicked off at most 4 days (96 hours) after the
  side's previous league game. When predicting game N, if the side's last
  league game N-1 was short and N-2 was not, the base is N-2's XI (the rested
  side); otherwise it is N-1's, as in L1.

"Started last" and "minutes last time" are read from the base game; every
other step and parameter is L1's production code (r 0.88, r_gk 0.98, e 0.7,
c 1.0, a 0.15). No parameter is tuned: the 4-day rule is fixed here, before
scoring, because 2026/27 has had only one congested league round (GW13 ->
GW14) and FPL start records only exist for this season.

Splits (2026/27): validation GW14 (reported, not decisive: disclosed, its
Saturday line-ups were compared with the model before registration), holdout
GW15-GW21 (the Christmas and New Year rounds), scored once with
--open-holdout after every GW21 side has 11 starts.

Adopt iff, on the holdout, over the side-games where the rule changes the base
(L3 differs from L1), counting every player in the published pre-deadline
snapshot: (1) L3 beats the published model on BOTH Brier and log loss, AND
(2) L3's predicted XIs get at least as many starters right. Elsewhere L3 is
L1 by construction.

  python scripts/lab_l3_rested_base.py [--open-holdout] [--cache DIR] [--no-write]
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import timedelta

sys.path.insert(0, os.path.dirname(__file__))
import lab_x1_start_model as x1  # noqa: E402
from lab_l1_last_xi import add_context, predict_l1  # noqa: E402

EXPERIMENT = "L3_rested_base"
SPLITS = {"validation": (14, 14), "holdout": (15, 21)}
L1_PRODUCTION = {"r": 0.88, "r_gk": 0.98, "e": 0.7, "c": 1.0, "a": 0.15}
SHORT = timedelta(days=4)


def base_game(past: list[int], ko: dict) -> int | None:
    """The game whose XI L3 starts from. `past` = the side's finished league
    games before this one, oldest first; ko = kickoff by fixture (all of the
    side's league games, so a game's own predecessor can be found)."""
    if not past:
        return None
    last = past[-1]
    if len(past) < 2:
        return last
    def short(i: int) -> bool:
        return i >= 1 and ko[past[i]] - ko[past[i - 1]] <= SHORT
    n1 = len(past) - 1
    if short(n1) and not short(n1 - 1):
        return past[-2]
    return last


def rebase(rows: list[dict], data: dict) -> int:
    """Points each row's started_last / last_min at the L3 base game. Returns
    how many side-games changed. Keeps L1's values as l1_started_last."""
    ko = {int(f["fpl_fixture_id"]): x1.ts(f["kickoff_time"]) for f in data["fixtures"] if f["kickoff_time"]}
    fin = {int(f["fpl_fixture_id"]) for f in data["fixtures"] if f["finished"] == "True"}
    games: dict[int, list[int]] = {}
    for f in data["fixtures"]:
        if f["kickoff_time"]:
            for t in (int(f["fpl_home_team_id"]), int(f["fpl_away_team_id"])):
                games.setdefault(t, []).append(int(f["fpl_fixture_id"]))
    for t in games:
        games[t].sort(key=lambda g: ko[g])
    pg = {(int(r["fpl_player_id"]), int(r["fpl_fixture_id"])): r for r in data["pg"]}
    changed = set()
    for r in rows:
        past = [g for g in games[r["team"]] if ko[g] < ko[r["fid"]] and g in fin]
        b = base_game(past, ko)
        r["l1_started_last"], r["l1_last_min"] = r["started_last"], r["last_min"]
        r["rebased"] = bool(past) and b != past[-1]
        if r["rebased"]:
            rec = pg.get((r["pid"], b))
            r["started_last"] = float(int(rec["starts"]) > 0) if rec else 0.0
            r["last_min"] = int(rec["minutes"] or 0) if rec else 0
            changed.add((r["fid"], r["team"]))
    return len(changed)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--open-holdout", action="store_true")
    ap.add_argument("--cache", default="/tmp/l3_cache")
    ap.add_argument("--no-write", action="store_true")
    args = ap.parse_args()

    data = x1.load_data(args.cache)
    rows = [r for r in x1.build_rows(data) if r["single"] and r["n_past"] > 0]
    add_context(rows, data)
    l1 = predict_l1(rows, L1_PRODUCTION)
    print("side-games rebased", rebase(rows, data))
    l3 = predict_l1(rows, L1_PRODUCTION)

    last_gw = SPLITS["holdout"][1] if args.open_holdout else SPLITS["validation"][1]
    for g in range(SPLITS["validation"][0], last_gw + 1):
        starts = sum(r["y"] for r in rows if r["gw"] == g)
        sides = len({(r["fid"], r["team"]) for r in rows if r["gw"] == g})
        if starts != 11 * sides or sides == 0:
            sys.exit(f"GW{g}: {starts} starts for {sides} sides; line-ups incomplete, not scoring")

    pub: dict[tuple[int, str, int], tuple[str, float]] = {}
    for p in data["published"]:
        if p["start_probability"] == "":
            continue
        k = (int(p["fpl_event_id"]), p["fixture_id"], int(p["fpl_player_id"]))
        if k not in pub or p["snapshot_at"] > pub[k][0]:
            pub[k] = (p["snapshot_at"], float(p["start_probability"]))

    splits = ["validation"] + (["holdout"] if args.open_holdout else [])
    code_ref = os.environ.get("GITHUB_SHA", "local")
    summary = {"rule": "base = N-2's XI when N-1 came <= 4 days after N-2 and N-2 did not", "l1_production": L1_PRODUCTION, "splits": {}}
    scorings = []
    for split in splits:
        lo, hi = SPLITS[split]
        side_games = {(r["fid"], r["team"]) for r in rows if lo <= r["gw"] <= hi and r["rebased"]}
        rs = [r for r in rows if lo <= r["gw"] <= hi and (r["fid"], r["team"]) in side_games
              and (r["gw"], r["canon"], r["pid"]) in pub]
        cur = {(r["pid"], r["fid"]): pub[(r["gw"], r["canon"], r["pid"])][1] for r in rs}
        res = {"L3 (registered)": x1.evaluate(rs, l3), "L1 recomputed": x1.evaluate(rs, l1),
               "published model": x1.evaluate(rs, cur)}
        a, c = res["L3 (registered)"], res["published model"]
        verdict = {"side_games": len(side_games),
                   "paired_brier_l3_minus_published": x1.paired_brier(rs, l3, cur),
                   "paired_brier_l3_minus_l1": x1.paired_brier(rs, l3, l1),
                   "beats_published_on_both": a["brier"] < c["brier"] and a["log_loss"] < c["log_loss"],
                   "starters_margin_over_published": a["starters_right"] - c["starters_right"]}
        verdict["passes_rule"] = verdict["beats_published_on_both"] and verdict["starters_margin_over_published"] >= 0
        summary["splits"][split] = {"gws": SPLITS[split], "results": res, **verdict}
        print(split, json.dumps(summary["splits"][split], default=str))
        for label, m in res.items():
            scorings.append({"experiment_id": EXPERIMENT, "split": split, "variant": label, "n_matches": m["n"],
                             "metrics": m | (verdict if label.startswith("L3") else {}), "code_ref": code_ref})
    if args.open_holdout:
        summary["adopt"] = summary["splits"]["holdout"]["passes_rule"]
        print("PASS: ADOPT" if summary["adopt"] else "FAIL: DO NOT ADOPT")
    if args.no_write:
        return
    from supabase import create_client
    sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    for row in sorted(scorings, key=lambda r: r["split"] == "holdout"):
        sb.table("lab_scorings").insert(row).execute()
    sb.table("lab_experiments").update({"variants_tried": 1, "status": "holdout_opened" if args.open_holdout else "validated"}) \
        .eq("experiment_id", EXPERIMENT).execute()
    sb.table("analysis_results").insert({"analysis_id": "lab_l3_rested_base", "code_ref": code_ref, "result": summary}).execute()
    print("Saved lab_scorings and analysis_results lab_l3_rested_base")


if __name__ == "__main__":
    main()
