"""Each player's simulated spread of FPL points for the next gameweeks.

Chris, 2 Dec 2026 (on an Ask the Shark captaincy answer): "Basic projections
plus a distribution of the possibilities, plus the top 2/3 alternatives."

For the next three gameweeks, every player with a projection is simulated
20,000 times with the gameweek preview's own simulation
(analysis_squad_variance.simulate: team goals per fixture, minutes from start
chance and exit bands, goals and assists from the player's share of his
team's goals). A double gameweek adds both fixtures. Stored per player and
gameweek in public.fpl_points_distribution:

  mean, p10 / p25 / p50 / p75 / p90       points (with expected bonus)
  p_blank   chance of 2 points or fewer   (whole points, as the preview)
  p_return  chance of a goal or an assist
  p_haul    chance of 10 points or more
  q         the 0th..100th percentiles, so a group of options can be
            compared (chance each scores the most) without re-simulating

Run by the FPL projections pipeline after pass 2. Rows for a gameweek are
replaced as a whole. Usage: python scripts/fpl_points_distribution.py [--gameweeks 3]
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from collections import defaultdict

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from analysis_squad_variance import simulate  # noqa: E402
from fpl_gameweek_report import BLANK_AT, HAUL_AT, SIM_WORLDS, Data, fixture_goals, load_context, sim_players  # noqa: E402


def distribution(d: Data, ctx: dict, gw: int, seed: int) -> list[dict]:
    ids = list(ctx["players"])
    players, fixtures = sim_players(d, ctx, gw, False, ids, goals_override=fixture_goals(d, ctx, gw, False))
    if not players:
        return []
    rng = np.random.default_rng(seed)
    inv: list = []
    pts, base = simulate(players, fixtures, SIM_WORLDS, rng, with_base=True, involvements=inv)
    tot = defaultdict(lambda: np.zeros(SIM_WORLDS, dtype=np.float32))
    whole = defaultdict(lambda: np.zeros(SIM_WORLDS, dtype=np.float32))
    ret = defaultdict(lambda: np.zeros(SIM_WORLDS, dtype=bool))
    xpts = defaultdict(float)
    for j, p in enumerate(players):
        tot[p["id"]] += pts[:, j]
        whole[p["id"]] += base[:, j]
        ret[p["id"]] |= inv[j]
        xpts[p["id"]] += p["xpts"]
    out = []
    for pid, v in tot.items():
        q = np.percentile(v, np.arange(101))
        out.append({
            "fpl_player_id": pid, "xpts": round(xpts[pid], 3), "mean": round(float(v.mean()), 3),
            "p10": round(float(q[10]), 2), "p25": round(float(q[25]), 2), "p50": round(float(q[50]), 2),
            "p75": round(float(q[75]), 2), "p90": round(float(q[90]), 2),
            "p_blank": round(float((whole[pid] <= BLANK_AT).mean()), 4),
            "p_return": round(float(ret[pid].mean()), 4),
            "p_haul": round(float((v >= HAUL_AT).mean()), 4),
            "q": [round(float(x), 2) for x in q],
        })
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gameweeks", type=int, default=3)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    from db_direct import DirectDB
    d = Data(DirectDB(os.environ["SUPABASE_DB_URL"], statement_timeout_s=300, client_timeout_s=360))
    first = d.one("""select min(fpl_event_id) from public.fpl_gameweeks
                      where season_id = public.fpl_current_season_id() and deadline_time > now()""")
    if first is None:
        print("No gameweek ahead: nothing to do.")
        return 0
    model = d.one("""select model_version from public.fpl_player_projections
                      where season_id = public.fpl_current_season_id() order by generated_at desc limit 1""")
    for gw in range(first, first + a.gameweeks):
        ctx = load_context(d, gw)
        if gw not in ctx["gws"]:
            break
        rows = distribution(d, ctx, gw, seed=gw * 1000 + 41)
        top = sorted(rows, key=lambda r: -r["mean"])[:3]
        print(f"GW{gw}: {len(rows)} players; top " + ", ".join(
            f"{ctx['players'][r['fpl_player_id']]['web_name']} {r['mean']:.2f} ({r['p10']:.0f}-{r['p90']:.0f}, blank {r['p_blank']:.0%})" for r in top))
        if a.dry_run or not rows:
            continue
        n = d.one("select public.fpl_points_distribution_store(%s, %s, %s, %s::jsonb)",
                  (ctx["season_id"], gw, model, json.dumps(rows)))
        print(f"  stored {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
