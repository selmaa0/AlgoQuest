import os
from datetime import datetime, timedelta, timezone

import redis

STREAM = "algoquest:progress-events"
GROUP = "leaderboard-service"
SEEN = "algoquest:leaderboard:seen"


def connection():
    return redis.Redis.from_url(os.getenv("REDIS_URL", "redis://redis:6379"),
                                decode_responses=True, socket_connect_timeout=3, socket_timeout=5)


def board_keys(date):
    date = date.astimezone(timezone.utc)
    monday = date.date() - timedelta(days=date.weekday())
    return ("algoquest:leaderboard:all", "algoquest:leaderboard:week:" + monday.isoformat(),
            "algoquest:leaderboard:month:" + date.strftime("%Y-%m"))


APPLY = """
if redis.call('SADD', KEYS[1], ARGV[1]) == 1 then
    for i = 2, 4 do redis.call('ZINCRBY', KEYS[i], ARGV[3], ARGV[2]) end
end
if ARGV[4] ~= '' then redis.call('XACK', KEYS[5], ARGV[5], ARGV[4]) end
"""


def apply(client, user_id, challenge_id, points, occurred, message_id=""):
    user_id, challenge_id, points = int(user_id), int(challenge_id), int(points)
    if user_id <= 0 or challenge_id <= 0 or points < 0:
        raise ValueError("Invalid progress event")
    date = datetime.fromisoformat(occurred.replace("Z", "+00:00"))
    if date.tzinfo is None:
        raise ValueError("Timezone required")
    client.eval(APPLY, 5, SEEN, *board_keys(date), STREAM,
                f"{user_id}:{challenge_id}", str(user_id), points, message_id, GROUP)


def backfill(client):
    for key in client.scan_iter(match="algoquest:progress:*"):
        user_id = key.rsplit(":", 1)[-1]
        for challenge_id, raw in client.hgetall(key).items():
            import json
            item = json.loads(raw)
            apply(client, user_id, challenge_id, item["points"], item["completedAt"])
