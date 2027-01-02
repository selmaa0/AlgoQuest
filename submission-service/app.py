import base64
import json
import logging
import os
import time
import uuid
from pathlib import Path
from typing import Literal

import httpx
from fastapi import FastAPI, Header, HTTPException
from kubernetes import client, config
from kubernetes.client.exceptions import ApiException
from pydantic import BaseModel, Field
from scoring import hint_status, publish_completed, reveal_hint
import history

app = FastAPI(title="AlgoQuest Submission Service")
log = logging.getLogger("submission-service")
SUITES = json.loads(Path(__file__).with_name("suites.json").read_text(encoding="utf-8"))
USER_URL = os.getenv("USER_SERVICE_URL", "http://user-service:8081")
CHALLENGE_URL = os.getenv("CHALLENGE_SERVICE_URL", "http://algoquest-service:8080")
RUNNER_NAMESPACE = os.getenv("RUNNER_NAMESPACE", "algoquest-runners")
RUNNER_IMAGE = os.getenv("RUNNER_IMAGE", "algoquest-runner:local")


class Submission(BaseModel):
    challengeId: int = Field(gt=0)
    language: Literal["javascript", "python"]
    code: str = Field(min_length=1, max_length=20000)


class HintRequest(BaseModel):
    challengeId: int = Field(gt=0)


def fetch_json(url, authorization=None):
    try:
        response = httpx.get(url, headers={"Authorization": authorization} if authorization else {}, timeout=4)
        if response.status_code in (401, 403, 404):
            raise HTTPException(response.status_code, "Accès ou ressource indisponible")
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(503, "Service distant indisponible") from exc


def encode(value):
    return base64.b64encode(value.encode()).decode()


def run_job(language, code, inputs):
    # Only the trusted service can create jobs in the isolated runner namespace.
    if os.getenv("RUNNER_ENABLED", "false").lower() != "true":
        raise HTTPException(503, "Exécuteur désactivé : isolation réseau à vérifier")
    try:
        config.load_incluster_config()
        batch, core = client.BatchV1Api(), client.CoreV1Api()
    except Exception as exc:
        raise HTTPException(503, "Exécuteur Kubernetes indisponible") from exc
    name = "submission-" + uuid.uuid4().hex
    env = [
        client.V1EnvVar(name="LANGUAGE", value=language),
        client.V1EnvVar(name="CODE_B64", value=encode(code)),
        client.V1EnvVar(name="INPUTS_B64", value=encode(json.dumps(inputs))),
    ]
    container = client.V1Container(
        name="runner", image=RUNNER_IMAGE, image_pull_policy="IfNotPresent", env=env,
        security_context=client.V1SecurityContext(
            allow_privilege_escalation=False, read_only_root_filesystem=True,
            capabilities=client.V1Capabilities(drop=["ALL"]),
        ),
        resources=client.V1ResourceRequirements(
            requests={"cpu": "100m", "memory": "64Mi"},
            limits={"cpu": "500m", "memory": "256Mi"},
        ),
    )
    pod = client.V1PodSpec(
        containers=[container], restart_policy="Never", automount_service_account_token=False,
        security_context=client.V1PodSecurityContext(
            run_as_non_root=True, run_as_user=10001, run_as_group=10001,
            seccomp_profile=client.V1SeccompProfile(type="RuntimeDefault"),
        ),
    )
    job = client.V1Job(
        metadata=client.V1ObjectMeta(name=name),
        spec=client.V1JobSpec(
            backoff_limit=0, active_deadline_seconds=30, ttl_seconds_after_finished=60,
            template=client.V1PodTemplateSpec(metadata=client.V1ObjectMeta(labels={"job-name": name}), spec=pod),
        ),
    )
    created = False
    try:
        batch.create_namespaced_job(RUNNER_NAMESPACE, job)
        created = True
        deadline = time.monotonic() + 40
        while time.monotonic() < deadline:
            pods = core.list_namespaced_pod(RUNNER_NAMESPACE, label_selector="job-name=" + name).items
            for item in pods:
                phase = item.status.phase
                if phase == "Succeeded":
                    response = core.read_namespaced_pod_log(item.metadata.name, RUNNER_NAMESPACE,
                                                            limit_bytes=65536, _preload_content=False)
                    try:
                        return json.loads(response.data)
                    finally:
                        response.release_conn()
                if phase == "Failed":
                    return {"error": "ExecutionError"}
            time.sleep(0.5)
        return {"error": "TimeLimitExceeded"}
    except (ApiException, ValueError, OSError) as exc:
        log.exception("Kubernetes runner failed")
        raise HTTPException(503, "Exécution Kubernetes indisponible") from exc
    finally:
        if created:
            try:
                batch.delete_namespaced_job(name, RUNNER_NAMESPACE, propagation_policy="Background")
            except ApiException:
                pass  # The TTL controller removes completed jobs.


def evaluate(results, cases):
    if results.get("error"):
        return results["error"] if results["error"] in ("TimeLimitExceeded", "ExecutionError") else "ExecutionError"
    values = results.get("results")
    if not isinstance(values, list) or len(values) != len(cases):
        return "ExecutionError"
    for actual, case in zip(values, cases):
        # JSON encoding distinguishes booleans from integers in Python.
        if json.dumps(actual, sort_keys=True) != json.dumps(case["expected"], sort_keys=True):
            return "WrongAnswer"
    return "Accepted"


@app.get("/health")
def health():
    return {"status": "UP"}


@app.get("/api/submissions/me")
def my_submissions(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    user = fetch_json(USER_URL + "/api/users/me", authorization)
    return history.recent(user["id"])


@app.post("/api/submissions/hint")
def hint(body: HintRequest, authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    user = fetch_json(USER_URL + "/api/users/me", authorization)
    challenge = fetch_json(CHALLENGE_URL + "/api/challenges/" + str(body.challengeId))
    return reveal_hint(user["id"], challenge)


@app.get("/api/submissions/hint/{challenge_id}")
def get_hint_status(challenge_id: int, authorization: str | None = Header(default=None)):
    if challenge_id <= 0:
        raise HTTPException(422, "Identifiant invalide")
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    user = fetch_json(USER_URL + "/api/users/me", authorization)
    challenge = fetch_json(CHALLENGE_URL + "/api/challenges/" + str(challenge_id))
    return hint_status(user["id"], challenge)


@app.post("/api/submissions")
def submit(body: Submission, authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    user = fetch_json(USER_URL + "/api/users/me", authorization)
    challenge = fetch_json(CHALLENGE_URL + "/api/challenges/" + str(body.challengeId))
    cases = SUITES.get(challenge.get("title"))
    if not cases:
        raise HTTPException(422, "Aucun jeu de tests configuré pour ce challenge")
    results = run_job(body.language, body.code, [case["input"] for case in cases])
    verdict = evaluate(results, cases)
    scoring = publish_completed(user["id"], challenge) if verdict == "Accepted" else {}
    history.record(user["id"], challenge, body.language, verdict, scoring)
    return {"verdict": verdict, "passed": verdict == "Accepted", "testCount": len(cases), **scoring}
