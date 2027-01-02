import json
import os
import subprocess
import time
import uuid

import httpx
import pytest

pytestmark = pytest.mark.skipif(os.getenv("RUN_COMPOSE_INTEGRATION") != "1",
                                reason="Requires the local Docker Compose stack")


def redis_command(*args):
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    result = subprocess.run(["docker", "compose", "exec", "-T", "redis", "redis-cli", "--raw", *args],
                            cwd=root, capture_output=True, text=True, check=True)
    return result.stdout.strip()


def test_stream_to_authenticated_api():
    base = os.getenv("ALGOQUEST_TEST_URL", "http://localhost:8088")
    suffix = uuid.uuid4().hex[:12]
    email, password = f"progress-{suffix}@example.com", uuid.uuid4().hex
    with httpx.Client(base_url=base, timeout=10) as client:
        response = client.post("/api/auth/register", json={
            "email": email, "username": "progress_" + suffix, "password": password})
        response.raise_for_status()
        user_id = response.json()["id"]
        response = client.post("/api/auth/login", json={"email": email, "password": password})
        response.raise_for_status()
        headers = {"Authorization": "Bearer " + response.json()["accessToken"]}
        assert client.get("/api/progress/me").status_code == 401
        initial = client.get("/api/progress/me", headers=headers)
        initial.raise_for_status()
        assert initial.json()["totalPoints"] == 0
        ids = []
        try:
            for points in ("10", "99"):
                ids.append(redis_command("XADD", "algoquest:events", "*",
                    "eventId", str(uuid.uuid4()), "type", "challenge_completed",
                    "userId", str(user_id), "challengeId", "987654", "points", points,
                    "occurredAt", "2027-01-02T12:00:00Z"))
            # Wait for both messages to be acknowledged before checking deduplication.
            for _ in range(50):
                group = redis_command("XRANGE", "algoquest:events", ids[-1], ids[-1])
                pending = redis_command("XPENDING", "algoquest:events", "progress-service", ids[-1], ids[-1], "1")
                if group and not pending and redis_command("HGET", f"algoquest:progress:{user_id}", "987654"):
                    # The group may not have received the second event yet.
                    info = redis_command("XINFO", "GROUPS", "algoquest:events")
                    if "lag" in info and info.split("lag")[-1].strip() == "0":
                        break
                time.sleep(0.2)
            else:
                pytest.fail("Worker did not acknowledge the test events")
            result = client.get("/api/progress/me", headers=headers)
            result.raise_for_status()
            assert result.json()["completedCount"] == 1
            assert result.json()["totalPoints"] == 10
        finally:
            if ids:
                redis_command("XDEL", "algoquest:events", *ids)
            redis_command("DEL", f"algoquest:progress:{user_id}")
