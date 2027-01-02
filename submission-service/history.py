import json
import os
from datetime import datetime, timezone
from uuid import uuid4

import redis
from fastapi import HTTPException


def connection():
    return redis.Redis.from_url(os.getenv("REDIS_URL", "redis://redis:6379"),
                                decode_responses=True, socket_connect_timeout=3, socket_timeout=3)


def key(user_id):
    return f"algoquest:submissions:{user_id}"


def record(user_id, challenge, language, verdict, scoring):
    entry = {"id": str(uuid4()), "challengeId": challenge["id"], "title": challenge["title"],
             "language": language, "verdict": verdict, "awardedPoints": scoring.get("awardedPoints", 0),
             "submittedAt": datetime.now(timezone.utc).isoformat()}
    try:
        with connection() as client:
            pipe = client.pipeline(transaction=True)
            pipe.lpush(key(user_id), json.dumps(entry))
            pipe.ltrim(key(user_id), 0, 99)
            pipe.execute()
    except redis.RedisError as exc:
        raise HTTPException(503, "Historique temporairement indisponible") from exc


def recent(user_id):
    try:
        with connection() as client:
            return [json.loads(item) for item in client.lrange(key(user_id), 0, 99)]
    except redis.RedisError as exc:
        raise HTTPException(503, "Historique temporairement indisponible") from exc
