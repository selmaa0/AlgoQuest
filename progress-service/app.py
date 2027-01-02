import os

import httpx
from fastapi import FastAPI, Header, HTTPException
from redis.exceptions import RedisError
from progress import connection, read_progress

app = FastAPI(title="AlgoQuest Progress Service")
USER_URL = os.getenv("USER_SERVICE_URL", "http://user-service:8081")


@app.get("/health")
def health():
    try:
        with connection() as client:
            client.ping()
    except RedisError as exc:
        raise HTTPException(503, "Redis indisponible") from exc
    return {"status": "UP"}


@app.get("/api/progress/me")
def my_progress(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    try:
        response = httpx.get(USER_URL + "/api/users/me", headers={"Authorization": authorization}, timeout=4)
        if response.status_code in (401, 403):
            raise HTTPException(401, "Session invalide")
        response.raise_for_status()
        user_id = int(response.json()["id"])
        if user_id <= 0:
            raise ValueError("Invalid user ID")
        with connection() as client:
            return read_progress(client, user_id)
    except (httpx.HTTPError, RedisError, ValueError, KeyError) as exc:
        raise HTTPException(503, "Progression temporairement indisponible") from exc
