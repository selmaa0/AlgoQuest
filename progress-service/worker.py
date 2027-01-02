import logging
import os
import signal
import time
import uuid

from redis.exceptions import RedisError, ResponseError
from progress import GROUP, STREAM, connection, process_event

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("progress-worker")
running = True


def stop(*_):
    global running
    running = False


def run():
    consumer = os.getenv("HOSTNAME", "worker") + "-" + uuid.uuid4().hex[:8]
    client = connection()
    initialized = False
    cursor = "0-0"
    last_claim = 0
    while running:
        try:
            if not initialized:
                try:
                    client.xgroup_create(STREAM, GROUP, id="0-0", mkstream=True)
                except ResponseError as exc:
                    if "BUSYGROUP" not in str(exc):
                        raise
                initialized = True
            if time.monotonic() - last_claim >= 10:
                claimed = client.xautoclaim(STREAM, GROUP, consumer, min_idle_time=30000,
                                             start_id=cursor, count=50)
                cursor, messages = claimed[0], claimed[1]
                for message_id, fields in messages:
                    process_event(client, message_id, fields)
                last_claim = time.monotonic()
            batches = client.xreadgroup(GROUP, consumer, {STREAM: ">"}, count=50, block=2000)
            for _, messages in batches:
                for message_id, fields in messages:
                    process_event(client, message_id, fields)
        except RedisError:
            log.exception("Redis indisponible ou consommation interrompue")
            initialized = False
            time.sleep(2)
    client.close()


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    run()
