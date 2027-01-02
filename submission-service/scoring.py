import os
import uuid
from datetime import datetime, timezone

import redis
from fastapi import HTTPException

HINTS = {
    "Factorielle": "Initialisez un résultat à 1, puis multipliez-le par chaque entier de 2 à n. Pensez au cas n = 0.",
    "Parcours en profondeur": "Construisez une liste de voisins triés pour chaque sommet. Une pile ou une fonction récursive permet de visiter un voisin avant de revenir en arrière.",
    "Hauteur d'un arbre": "Parcourez le tableau niveau par niveau. Ignorez les enfants nuls et comptez le nombre de niveaux qui contiennent au moins un nœud.",
}

# Check both new awards and progress created before hint support.
REVEAL = """
if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 1 or redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1 then
    return 0
end
redis.call('SADD', KEYS[3], ARGV[1])
return math.min(3, tonumber(ARGV[2]))
"""

HINT_STATUS = """
local completed = redis.call('HEXISTS', KEYS[1], ARGV[1]) == 1 or redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1
local unlocked = redis.call('SISMEMBER', KEYS[3], ARGV[1])
return {unlocked, completed and 0 or math.min(3, tonumber(ARGV[2]))}
"""

AWARD = """
if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 1 or redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1 then
    return {0, 0, 1}
end
local penalty = 0
if redis.call('SISMEMBER', KEYS[3], ARGV[1]) == 1 then
    penalty = math.min(3, tonumber(ARGV[3]))
end
local points = tonumber(ARGV[3]) - penalty
redis.call('XADD', KEYS[4], '*', 'eventId', ARGV[4], 'type', 'challenge_completed',
    'userId', ARGV[2], 'challengeId', ARGV[1], 'points', tostring(points),
    'hintPenalty', tostring(penalty), 'occurredAt', ARGV[5])
redis.call('HSET', KEYS[1], ARGV[1], tostring(points))
return {points, penalty, 0}
"""


def keys(user_id):
    return (f"algoquest:awards:{user_id}", f"algoquest:progress:{user_id}", f"algoquest:hints:{user_id}")


def connection():
    return redis.Redis.from_url(os.getenv("REDIS_URL", "redis://redis:6379"),
                                socket_connect_timeout=3, socket_timeout=3)


def reveal_hint(user_id, challenge):
    hint = HINTS.get(challenge.get("title"))
    if not hint:
        raise HTTPException(422, "Aucun indice disponible pour ce challenge")
    try:
        with connection() as client:
            penalty = client.eval(REVEAL, 3, *keys(user_id), str(challenge["id"]), max(0, challenge["points"]))
    except redis.RedisError as exc:
        raise HTTPException(503, "Indice temporairement indisponible") from exc
    return {"hint": hint, "hintPenalty": int(penalty)}


def hint_status(user_id, challenge):
    hint = HINTS.get(challenge.get("title"))
    if not hint:
        return {"available": False}
    try:
        with connection() as client:
            unlocked, penalty = client.eval(HINT_STATUS, 3, *keys(user_id), str(challenge["id"]), max(0, challenge["points"]))
    except redis.RedisError as exc:
        raise HTTPException(503, "Indice temporairement indisponible") from exc
    result = {"available": True, "hintPenalty": int(penalty)}
    if unlocked:
        result["hint"] = hint
    return result


def publish_completed(user_id, challenge):
    stream = os.getenv("EVENT_STREAM", "algoquest:events")
    try:
        with connection() as client:
            points, penalty, already = client.eval(
                AWARD, 4, *keys(user_id), stream, str(challenge["id"]), str(user_id),
                max(0, challenge["points"]), str(uuid.uuid4()), datetime.now(timezone.utc).isoformat())
    except redis.RedisError as exc:
        raise HTTPException(503, "Publication de la réussite indisponible") from exc
    return {"awardedPoints": int(points), "hintPenalty": int(penalty), "alreadyCompleted": bool(already)}
