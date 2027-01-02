import sys
from pathlib import Path
from unittest.mock import patch

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import scoring


def test_reveal_requires_known_challenge():
    with pytest.raises(scoring.HTTPException) as error:
        scoring.reveal_hint(7, {"id": 1, "title": "Inconnu", "points": 10})
    assert error.value.status_code == 422


def test_reveal_returns_server_penalty():
    with patch.object(scoring, "connection") as connect:
        connect.return_value.__enter__.return_value.eval.return_value = 3
        result = scoring.reveal_hint(7, {"id": 1, "title": "Factorielle", "points": 10})
        assert result["hintPenalty"] == 3
        assert connect.return_value.__enter__.return_value.eval.call_args.args[0] == scoring.REVEAL


def test_award_returns_server_result():
    with patch.object(scoring, "connection") as connect:
        connect.return_value.__enter__.return_value.eval.return_value = [7, 3, 0]
        assert scoring.publish_completed(7, {"id": 1, "points": 10}) == {
            "awardedPoints": 7, "hintPenalty": 3, "alreadyCompleted": False}
        assert connect.return_value.__enter__.return_value.eval.call_args.args[0] == scoring.AWARD


def test_repeat_award_returns_no_points():
    with patch.object(scoring, "connection") as connect:
        connect.return_value.__enter__.return_value.eval.return_value = [0, 0, 1]
        assert scoring.publish_completed(7, {"id": 1, "points": 10})["alreadyCompleted"]
