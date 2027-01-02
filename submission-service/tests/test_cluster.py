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
