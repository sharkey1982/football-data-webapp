"""simulate(involvements=...) adds a record without changing the points."""
import numpy as np

from analysis_squad_variance import simulate


def _player(pid, fixture, home):
    return {"id": pid, "pos": 3, "fixture": fixture, "home": home, "lam_for": 1.6, "lam_against": 1.1,
            "p_start": 0.9, "p_sub": 0.05, "xg": 0.45, "xa": 0.25, "xsaves": 0, "p_dc": 0.1, "bonus": 0.6, "flat": 0,
            "xpts": 5.5, "bands": np.array([0.1, 0.3, 0.6])}


FIX = {1: {"market_home_goals": 1.6, "market_away_goals": 1.1, "predicted_home_goals": 1.6, "predicted_away_goals": 1.1}}


def test_involvements_do_not_change_points():
    players = [_player(1, 1, True), _player(2, 1, False)]
    a = simulate(players, FIX, 5000, np.random.default_rng(7))
    inv = []
    b = simulate(players, FIX, 5000, np.random.default_rng(7), involvements=inv)
    assert np.array_equal(a, b)
    assert len(inv) == 2 and inv[0].dtype == bool
    # A goal or assist is always at least 3 points on top of appearance.
    assert (b[inv[0], 0] >= 3).all()
    assert 0.3 < inv[0].mean() < 0.7
