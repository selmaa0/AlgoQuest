import logging
import signal
import time
import uuid

from redis.exceptions import RedisError, ResponseError
from ranking import GROUP, STREAM, apply, backfill, connection

logging.basicConfig(level=logging.INFO)
running = True


def stop(*_):
    global running
    running = False


def consume(client, message_id, fields):
    try:
        if fields.get("type") != "progress_updated":
            raise ValueError("Unexpected event")
        apply(client, fields["userId"], fields["challengeId"], fields["points"],
              fields["occurredAt"], message_id)
    except (ValueError, KeyError, TypeError):
        logging.warning("Invalid progress event %s", message_id)
        client.xack(STREAM, GROUP, message_id)


def run():
    consumer = uuid.uuid4().hex
    with connection() as client:
        initialized, last_claim, cursor = False, 0, "0-0"
        while running:
            try:
                if not initialized:
                    try:
                        client.xgroup_create(STREAM, GROUP, id="0-0", mkstream=True)
                    except ResponseError as exc:
                        if "BUSYGROUP" not in str(exc):
                            raise
                    backfill(client)
                    initialized = True
                if time.monotonic() - last_claim >= 10:
                    claimed = client.xautoclaim(STREAM, GROUP, consumer, 30000, cursor, count=50)
                    cursor = claimed[0]
                    for message_id, fields in claimed[1]:
                        consume(client, message_id, fields)
                    last_claim = time.monotonic()
                for _, messages in client.xreadgroup(GROUP, consumer, {STREAM: ">"}, count=50, block=2000):
                    for message_id, fields in messages:
                        consume(client, message_id, fields)
            except RedisError:
                logging.exception("Redis unavailable")
                initialized = False
                time.sleep(2)


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    run()
