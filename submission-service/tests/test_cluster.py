import os
import time
import uuid

import httpx
import pytest

pytestmark = pytest.mark.skipif(not os.getenv("ALGOQUEST_CLUSTER_URL"),
                                reason="Requires an isolated Minikube cluster")


def test_submission_and_progress_through_ingress():
    suffix = uuid.uuid4().hex[:12]
    email, password = f"cluster-{suffix}@example.com", uuid.uuid4().hex
    with httpx.Client(base_url=os.environ["ALGOQUEST_CLUSTER_URL"], timeout=45) as client:
        response = client.post("/api/auth/register", json={
            "email": email, "username": "cluster_" + suffix, "password": password})
        response.raise_for_status()
        response = client.post("/api/auth/login", json={"email": email, "password": password})
        response.raise_for_status()
        headers = {"Authorization": "Bearer " + response.json()["accessToken"]}
        response = client.get("/api/challenges")
        response.raise_for_status()
        challenge = next(item for item in response.json() if item["title"] == "Factorielle")
        body = {"challengeId": challenge["id"], "language": "python",
                "code": "def solve(s):\n n=int(s)\n r=1\n for i in range(2,n+1): r*=i\n return r"}
        response = client.post("/api/submissions", json=body, headers=headers)
        assert response.status_code == 200, response.text
        assert response.json()["verdict"] == "Accepted"
        body.update(language="javascript", code="function solve(s) { let r=1; for(let i=2;i<=Number(s);i++) r*=i; return r; }")
        response = client.post("/api/submissions", json=body, headers=headers)
        response.raise_for_status()
        assert response.json()["verdict"] == "Accepted"
        body["code"] = "function solve(s) { return -1; }"
        response = client.post("/api/submissions", json=body, headers=headers)
        response.raise_for_status()
        assert response.json()["verdict"] == "WrongAnswer"
        for _ in range(30):
            response = client.get("/api/progress/me", headers=headers)
            response.raise_for_status()
            if response.json()["completedCount"] == 1:
                break
            time.sleep(1)
        assert response.json()["completedCount"] == 1
        assert response.json()["totalPoints"] == challenge["points"]


def test_hint_penalty_is_applied_once():
    suffix = uuid.uuid4().hex[:12]
    email, password = f"hint-{suffix}@example.com", uuid.uuid4().hex
    with httpx.Client(base_url=os.environ["ALGOQUEST_CLUSTER_URL"], timeout=45) as client:
        client.post("/api/auth/register", json={
            "email": email, "username": "hint_" + suffix, "password": password}).raise_for_status()
        login = client.post("/api/auth/login", json={"email": email, "password": password})
        login.raise_for_status()
        headers = {"Authorization": "Bearer " + login.json()["accessToken"]}
        catalog = client.get("/api/challenges")
        catalog.raise_for_status()
        challenge = next(item for item in catalog.json() if item["title"] == "Factorielle")
        status_url = "/api/submissions/hint/" + str(challenge["id"])
        status = client.get(status_url, headers=headers)
        status.raise_for_status()
        assert "hint" not in status.json()
        for _ in range(2):
            hint = client.post("/api/submissions/hint", headers=headers, json={"challengeId": challenge["id"]})
            hint.raise_for_status()
            assert hint.json()["hintPenalty"] == 3
        assert client.get(status_url, headers=headers).json()["hint"]
        body = {"challengeId": challenge["id"], "language": "python",
                "code": "def solve(s):\n n=int(s)\n r=1\n for i in range(2,n+1): r*=i\n return r"}
        first = client.post("/api/submissions", headers=headers, json=body)
        first.raise_for_status()
        assert first.json()["awardedPoints"] == max(0, challenge["points"] - 3)
        assert first.json()["hintPenalty"] == min(3, challenge["points"])
        repeat = client.post("/api/submissions", headers=headers, json=body)
        repeat.raise_for_status()
        assert repeat.json()["alreadyCompleted"] and repeat.json()["awardedPoints"] == 0
        for _ in range(30):
            progress = client.get("/api/progress/me", headers=headers)
            progress.raise_for_status()
            if progress.json()["completedCount"]:
                break
            time.sleep(1)
        assert progress.json()["totalPoints"] == max(0, challenge["points"] - 3)
        history = client.get("/api/submissions/me", headers=headers)
        history.raise_for_status()
        assert len(history.json()) == 2
        assert history.json()[0]["verdict"] == "Accepted"
        for _ in range(30):
            board = client.get("/api/leaderboard?period=weekly", headers=headers)
            board.raise_for_status()
            if board.json()["myRank"] is not None:
                break
            time.sleep(1)
        assert board.json()["myPoints"] == max(0, challenge["points"] - 3)
