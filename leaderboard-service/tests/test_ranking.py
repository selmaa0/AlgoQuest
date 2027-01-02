import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ranking


def test_periods_use_utc_and_monday():
    keys = ranking.board_keys(datetime(2027, 1, 3, 23, tzinfo=timezone.utc))
    assert keys == ("algoquest:leaderboard:all", "algoquest:leaderboard:week:2026-12-28",
                    "algoquest:leaderboard:month:2027-01")


def test_apply_uses_unique_player_challenge_key():
    client = MagicMock()
    ranking.apply(client, 7, 3, 10, "2027-01-03T23:00:00Z", "12-0")
    args = client.eval.call_args.args
    assert args[0] == ranking.APPLY
    assert args[7:] == ("7:3", "7", 10, "12-0", ranking.GROUP)


@pytest.mark.parametrize("values", [(0, 3, 10), (7, -1, 10), (7, 3, -1)])
def test_invalid_scores(values):
    with pytest.raises(ValueError):
        ranking.apply(MagicMock(), *values, "2027-01-03T23:00:00Z")
