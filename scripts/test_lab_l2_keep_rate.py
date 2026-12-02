"""L2 with pooled keep rates reproduces L1 exactly; own records move regulars up and rotation risks down."""
import random

from lab_l1_last_xi import predict_l1
from lab_l2_keep_rate import L1_PRODUCTION, add_history, predict


def _rows(seed=3):
    rnd = random.Random(seed)
    rows = []
    for gw in range(2, 8):
        for team in (1, 2):
            fid = gw * 10 + team
            for i in range(16):
                pos = "GK" if i in (0, 15) else ("DEF" if i < 6 else "MID" if i < 11 else "FWD")
                rows.append({"pid": team * 100 + i, "fid": fid, "team": team, "gw": gw, "pos": pos,
                             "started_last": 1.0 if i < 11 else 0.0, "last_min": rnd.choice([90, 90, 45]),
                             "start_rate5": rnd.random(), "chance": rnd.choice([1.0, 1.0, 1.0, 0.75, 0.0]),
                             "cup_midweek": 0.0, "y": 1 if (i < 10 or i == 11) else 0})
    return rows


def test_pooled_is_l1():
    rows = _rows()
    add_history(rows)
    a = predict(rows, L1_PRODUCTION, own=False)
    b = predict_l1(rows, L1_PRODUCTION)
    assert a.keys() == b.keys() and all(abs(a[k] - b[k]) < 1e-12 for k in a)


def test_own_record_moves_regulars():
    rows = _rows()
    add_history(rows)
    prm = {**L1_PRODUCTION, "m": 4, "r_max": 0.98}
    own = predict(rows, prm)
    pooled = predict(rows, L1_PRODUCTION, own=False)
    last = [r for r in rows if r["gw"] == 7 and r["chance"] == 1.0 and r["last_min"] == 90 and r["pos"] != "GK"]
    reg = [r for r in last if r["pid"] % 100 < 10 and r["keep_n"] >= 3]   # always restart
    rot = [r for r in last if r["pid"] % 100 == 10 and r["keep_n"] >= 3]  # starts last, then dropped
    assert reg and all(own[(r["pid"], r["fid"])] > pooled[(r["pid"], r["fid"])] for r in reg)
    assert all(own[(r["pid"], r["fid"])] < pooled[(r["pid"], r["fid"])] for r in rot)


def test_history_uses_only_earlier_gameweeks():
    rows = _rows()
    add_history(rows)
    first = [r for r in rows if r["gw"] == 2]
    assert all(r["keep_n"] == 0 for r in first)
