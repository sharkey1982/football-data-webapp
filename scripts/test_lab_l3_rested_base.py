"""L3: after a short-turnaround league game, the base is the rested XI before it; otherwise L1's last XI."""
from datetime import datetime, timedelta

from lab_l3_rested_base import base_game

T0 = datetime(2026, 11, 28, 15)


def _ko(days: list[float]) -> tuple[list[int], dict]:
    games = list(range(1, len(days) + 1))
    return games, {g: T0 + timedelta(days=d) for g, d in zip(games, days)}


def test_weekly_games_keep_last_xi():
    past, ko = _ko([0, 7, 14])
    assert base_game(past, ko) == 3


def test_after_midweek_game_use_rested_xi_before_it():
    # Sat 28 Nov, Wed 2 Dec (4 days later), predicting Sat 5 Dec: base = Sat 28 Nov.
    past, ko = _ko([0, 4])
    assert base_game(past, ko) == 1


def test_five_days_is_not_short():
    past, ko = _ko([0, 5])
    assert base_game(past, ko) == 2


def test_run_of_short_games_keeps_last_xi():
    # Boxing Day, 29 Dec, 1 Jan: the game before the last was short too, so no rested XI to fall back on.
    past, ko = _ko([0, 3, 6])
    assert base_game(past, ko) == 3


def test_after_the_weekend_following_midweek():
    # Sat, Wed, Sat, predicting the next Sat: last game (Sat) came 3 days after Wed -> short; Wed was short too -> last XI.
    past, ko = _ko([0, 4, 7])
    assert base_game(past, ko) == 3


def test_first_games():
    assert base_game([], {}) is None
    past, ko = _ko([0])
    assert base_game(past, ko) == 1
