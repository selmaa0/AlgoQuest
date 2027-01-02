import json
import os
from datetime import datetime
from uuid import UUID

import redis

STREAM = os.getenv("EVENT_STREAM", "algoquest:events")
GROUP = os.getenv("PROGRESS_GROUP", "progress-service")
DEAD_STREAM = STREAM + ":invalid"


def connection():
    return redis.Redis.from_url(os.getenv("REDIS_URL", "redis://redis:6379"),
                                decode_responses=True, socket_connect_timeout=3,
                                socket_timeout=5)


def progress_key(user_id):
    return "algoquest:progress:" + str(user_id)


def parse_event(fields):
    if fields.get("type") != "challenge_completed":
        raise ValueError("Unsupported event type")
    UUID(fields["eventId"])
    user_id, challenge_id, points = (int(fields[name]) for name in ("userId", "challengeId", "points"))
    if user_id <= 0 or challenge_id <= 0 or not 0 <= points <= 1000000:
        raise ValueError("Invalid identifiers or points")
    occurred = datetime.fromisoformat(fields["occurredAt"].replace("Z", "+00:00"))
    if occurred.tzinfo is None:
        raise ValueError("Timestamp must include timezone")
    value = {"points": points, "completedAt": occurred.isoformat()}
    if "hintPenalty" in fields:
        penalty = int(fields["hintPenalty"])
        if not 0 <= penalty <= 3:
            raise ValueError("Invalid hint penalty")
        value["hintPenalty"] = penalty
    return user_id, challenge_id, value


# Record a challenge only once per user, and acknowledge in the same transaction.
APPLY = """
redis.call('HSETNX', KEYS[1], ARGV[1], ARGV[2])
return redis.call('XACK', KEYS[2], ARGV[3], ARGV[4])
"""

DEAD_LETTER = """
redis.call('XADD', KEYS[2], '*', 'sourceId', ARGV[1], 'reason', ARGV[2])
return redis.call('XACK', KEYS[1], ARGV[3], ARGV[1])
"""


def process_event(client, message_id, fields):
    try:
        user_id, challenge_id, value = parse_event(fields)
    except (KeyError, ValueError, TypeError):
        client.eval(DEAD_LETTER, 2, STREAM, DEAD_STREAM, message_id, "InvalidEvent", GROUP)
        return False
    client.eval(APPLY, 2, progress_key(user_id), STREAM, str(challenge_id),
                json.dumps(value), GROUP, message_id)
    return True


def read_progress(client, user_id):
    entries = client.hgetall(progress_key(user_id))
    challenges = [{"challengeId": int(challenge_id), **json.loads(value)}
                  for challenge_id, value in entries.items()]
    challenges.sort(key=lambda item: item["challengeId"])
    return {"userId": user_id, "completedCount": len(challenges),
            "totalPoints": sum(item["points"] for item in challenges), "challenges": challenges}
