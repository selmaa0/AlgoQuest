import json
import os
import subprocess
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as service


def test_verdicts():
    cases = [{"expected": 120}]
    assert service.evaluate({"results": [120]}, cases) == "Accepted"
    assert service.evaluate({"results": [119]}, cases) == "WrongAnswer"
    assert service.evaluate({"results": [True]}, [{"expected": 1}]) == "WrongAnswer"
    assert service.evaluate({"error": "TimeLimitExceeded"}, cases) == "TimeLimitExceeded"
    assert service.evaluate({"results": []}, cases) == "ExecutionError"


def test_runner_disabled_by_default(monkeypatch):
    monkeypatch.delenv("RUNNER_ENABLED", raising=False)
    with pytest.raises(service.HTTPException) as error:
        service.run_job("python", "def solve(s): return 1", ["0"])
    assert error.value.status_code == 503


def test_job_uses_restricted_pod_and_cleans_up(monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setenv("RUNNER_ENABLED", "true")
    pod = SimpleNamespace(status=SimpleNamespace(phase="Succeeded"), metadata=SimpleNamespace(name="runner"))
    with patch.object(service.config, "load_incluster_config"), \
         patch.object(service.client, "BatchV1Api") as batch, \
         patch.object(service.client, "CoreV1Api") as core:
        core.return_value.list_namespaced_pod.return_value.items = [pod]
        core.return_value.read_namespaced_pod_log.return_value.data = b'{"results":[1]}'
        assert service.run_job("python", "def solve(s): return 1", ["0"]) == {"results": [1]}
        namespace, job = batch.return_value.create_namespaced_job.call_args.args
        assert namespace == service.RUNNER_NAMESPACE
        assert job.spec.template.spec.automount_service_account_token is False
        assert job.spec.template.spec.containers[0].security_context.read_only_root_filesystem
        batch.return_value.delete_namespaced_job.assert_called_once()


def test_authentication_and_event():
    client = TestClient(service.app)
    body = {"challengeId": 1, "language": "python", "code": "def solve(s): return 1"}
    assert client.post("/api/submissions", json=body).status_code == 401
    with patch.object(service, "fetch_json", side_effect=[{"id": 7}, {"id": 1, "title": "Factorielle", "points": 10}]), \
         patch.object(service, "run_job", return_value={"results": [1, 120, 40320, 1]}), \
         patch.object(service.history, "record"), \
         patch.object(service, "publish_completed", return_value={"awardedPoints": 10, "hintPenalty": 0, "alreadyCompleted": False}) as publish:
        response = client.post("/api/submissions", json=body, headers={"Authorization": "Bearer test"})
        assert response.json()["verdict"] == "Accepted"
        publish.assert_called_once_with(7, {"id": 1, "title": "Factorielle", "points": 10})


def test_wrong_answer_does_not_publish():
    with patch.object(service, "fetch_json", side_effect=[{"id": 7}, {"id": 1, "title": "Factorielle", "points": 10}]), \
         patch.object(service, "run_job", return_value={"results": [0, 0, 0, 0]}), \
         patch.object(service.history, "record"), patch.object(service, "publish_completed") as publish:
        response = TestClient(service.app).post("/api/submissions", json={
            "challengeId": 1, "language": "javascript", "code": "function solve(s) { return 0 }"
        }, headers={"Authorization": "Bearer test"})
        assert response.json()["verdict"] == "WrongAnswer"
        publish.assert_not_called()


@pytest.mark.parametrize("language,code", [
    ("python", "def solve(s):\n n=int(s)\n return 1 if n<2 else n*solve(str(n-1))"),
    ("javascript", "function solve(s) { let n=Number(s), r=1; while(n>1) r*=n--; return r; }"),
])
def test_runner(language, code):
    runner = Path(__file__).resolve().parents[2] / "submission-runner" / "runner.py"
    env = dict(os.environ, LANGUAGE=language, CODE_B64=service.encode(code),
               INPUTS_B64=service.encode(json.dumps(["0", "5"])))
    output = subprocess.check_output([sys.executable, str(runner)], env=env, text=True)
    assert json.loads(output) == {"results": [1, 120]}
