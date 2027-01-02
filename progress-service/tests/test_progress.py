import importlib.util
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

service_dir = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(service_dir))
spec = importlib.util.spec_from_file_location("progress_api", service_dir / "app.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
import progress


def event(**changes):
    return {"eventId": "123e4567-e89b-12d3-a456-426614174000",
            "type": "challenge_completed", "userId": "7", "challengeId": "3",
            "points": "10", "occurredAt": "2027-01-02T12:00:00Z", **changes}


def test_valid_event():
    user, challenge, data = progress.parse_event(event())
    assert (user, challenge, data["points"]) == (7, 3, 10)
    assert data["completedAt"] == "2027-01-02T12:00:00+00:00"


@pytest.mark.parametrize("changes", [
    {"eventId": "invalid"}, {"type": "other"}, {"userId": "0"},
    {"challengeId": "-1"}, {"points": "-1"}, {"points": "1000001"},
    {"occurredAt": "2027-01-02T12:00:00"}, {"occurredAt": "bad"},
])
def test_invalid_events(changes):
    with pytest.raises((ValueError, KeyError)):
        progress.parse_event(event(**changes))


def test_ack_and_dead_letter_use_atomic_scripts():
    redis = MagicMock()
    assert progress.process_event(redis, "1-0", event())
    assert redis.eval.call_args.args[0] == progress.APPLY
    assert not progress.process_event(redis, "2-0", {})
    assert redis.eval.call_args.args[0] == progress.DEAD_LETTER


def test_read_progress():
    redis = MagicMock()
    redis.hgetall.return_value = {
        "3": '{"points": 10, "completedAt": "2027-01-02T12:00:00+00:00"}',
        "1": '{"points": 5, "completedAt": "2027-01-01T12:00:00+00:00"}',
    }
    data = progress.read_progress(redis, 7)
    assert data["completedCount"] == 2
    assert data["totalPoints"] == 15
    assert [item["challengeId"] for item in data["challenges"]] == [1, 3]
    redis.hgetall.assert_called_once_with("algoquest:progress:7")


def test_requires_authentication():
    assert TestClient(app.app).get("/api/progress/me").status_code == 401


def test_rejects_invalid_token():
    with patch.object(app.httpx, "get", return_value=httpx.Response(401)):
        assert TestClient(app.app).get("/api/progress/me", headers={"Authorization": "Bearer bad"}).status_code == 401


def test_reads_only_authenticated_user():
    response = httpx.Response(200, json={"id": 7}, request=httpx.Request("GET", "http://user-service"))
    with patch.object(app.httpx, "get", return_value=response), patch.object(app, "connection") as connect:
        redis = connect.return_value.__enter__.return_value
        redis.hgetall.return_value = {}
        result = TestClient(app.app).get("/api/progress/me?userId=99", headers={"Authorization": "Bearer token"})
        assert result.status_code == 200
        assert result.json() == {"userId": 7, "completedCount": 0, "totalPoints": 0,
                                 "level": 1, "levelProgress": 0, "streak": 0, "badges": [], "challenges": []}
        redis.hgetall.assert_called_once_with("algoquest:progress:7")


def test_user_service_failure_returns_unavailable():
    with patch.object(app.httpx, "get", side_effect=httpx.ConnectError("unavailable")):
        assert TestClient(app.app).get("/api/progress/me", headers={"Authorization": "Bearer token"}).status_code == 503
