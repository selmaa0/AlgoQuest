import os
from datetime import datetime, timezone
from typing import Literal

import httpx
from fastapi import FastAPI, Header, HTTPException, Query
from redis.exceptions import RedisError
from ranking import board_keys, connection

app = FastAPI(title="AlgoQuest Leaderboard Service")
USER_URL = os.getenv("USER_SERVICE_URL", "http://user-service:8081")


@app.get("/health")
def health():
    try:
        with connection() as client:
            client.ping()
    except RedisError as exc:
        raise HTTPException(503, "Redis indisponible") from exc
    return {"status": "UP"}


@app.get("/api/leaderboard")
def leaderboard(period: Literal["all", "weekly", "monthly"] = "all",
                limit: int = Query(default=20, ge=1, le=50),
                authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Jeton Bearer requis")
    try:
        headers = {"Authorization": authorization}
        identity = httpx.get(USER_URL + "/api/users/me", headers=headers, timeout=4)
        if identity.status_code in (401, 403):
            raise HTTPException(401, "Session invalide")
        identity.raise_for_status()
        user_id = str(identity.json()["id"])
        key = board_keys(datetime.now(timezone.utc))[{"all": 0, "weekly": 1, "monthly": 2}[period]]
        with connection() as client:
            rows = client.zrevrange(key, 0, limit - 1, withscores=True)
            rank = client.zrevrank(key, user_id)
            score = client.zscore(key, user_id)
        names = {}
        if rows:
            response = httpx.post(USER_URL + "/api/users/display-names", headers=headers,
                                  json=[int(uid) for uid, _ in rows], timeout=4)
            response.raise_for_status()
            names = {str(item["id"]): item["username"] for item in response.json()}
        return {"period": period, "entries": [
            {"rank": index + 1, "userId": int(uid), "username": names.get(uid, "Joueur #" + uid), "points": int(points)}
            for index, (uid, points) in enumerate(rows)],
            "myRank": rank + 1 if rank is not None else None, "myPoints": int(score or 0)}
    except (httpx.HTTPError, RedisError, KeyError, ValueError) as exc:
        raise HTTPException(503, "Classement temporairement indisponible") from exc
