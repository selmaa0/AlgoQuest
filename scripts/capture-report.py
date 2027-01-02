"""Capture local AlgoQuest screens with Edge DevTools.

Requires requests and websocket-client. Creates a local demonstration account.
Run with the Istio gateway forwarded to localhost:8089.
"""
import base64
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import uuid

import requests
import websocket

BASE = "http://localhost:8089"
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "screenshots"
EDGE = Path(os.environ.get("EDGE_PATH", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    suffix = uuid.uuid4().hex[:8]
    email, password = f"demo-{suffix}@example.com", uuid.uuid4().hex
    response = requests.post(BASE + "/api/auth/register", json={
        "email": email, "username": "demo_" + suffix, "password": password}, timeout=60)
    response.raise_for_status()
    response = requests.post(BASE + "/api/auth/login", json={"email": email, "password": password}, timeout=60)
    response.raise_for_status()
    token = response.json()["accessToken"]
    catalog = requests.get(BASE + "/api/challenges", timeout=60)
    catalog.raise_for_status()
    challenge = next(x for x in catalog.json() if x["title"] == "Factorielle")
    response = requests.post(BASE + "/api/submissions", headers={"Authorization": "Bearer " + token},
                             json={"challengeId": challenge["id"], "language": "python",
                                   "code": "def solve(s):\n n=int(s)\n r=1\n for i in range(2,n+1): r*=i\n return r"},
                             timeout=90)
    response.raise_for_status()
    assert response.json()["verdict"] == "Accepted"
    with tempfile.TemporaryDirectory() as profile:
        process = subprocess.Popen([str(EDGE), "--headless", "--disable-gpu",
            "--remote-debugging-port=0", "--remote-allow-origins=*",
            "--user-data-dir=" + profile, "about:blank"],
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            portfile = Path(profile) / "DevToolsActivePort"
            for _ in range(100):
                if portfile.exists():
                    break
                time.sleep(.2)
            port = portfile.read_text().splitlines()[0]
            tabs = requests.get(f"http://127.0.0.1:{port}/json/list", timeout=10).json()
            ws = websocket.create_connection(next(t["webSocketDebuggerUrl"] for t in tabs if t["type"] == "page"), timeout=30)
            seq = 0

            def call(method, params=None):
                nonlocal seq
                seq += 1
                ws.send(json.dumps({"id": seq, "method": method, "params": params or {}}))
                while True:
                    reply = json.loads(ws.recv())
                    if reply.get("id") == seq:
                        if "error" in reply:
                            raise RuntimeError(reply["error"])
                        return reply.get("result", {})

            def evaluate(expression):
                return call("Runtime.evaluate", {"expression": expression, "returnByValue": True})["result"].get("value")

            def wait_for(expression):
                for _ in range(100):
                    if evaluate("Boolean(" + expression + ")"):
                        time.sleep(1)
                        return
                    time.sleep(.2)
                raise RuntimeError("Interface non disponible")

            def click(label):
                expression = "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === " + json.dumps(label) + ")"
                wait_for(expression)
                evaluate(expression + ".click()")

            def shot(name):
                image = call("Page.captureScreenshot", {"format": "png"})["data"]
                (OUT / (name + ".png")).write_bytes(base64.b64decode(image))

            call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
            call("Page.navigate", {"url": BASE})
            wait_for("document.body.innerText.includes('Bienvenue sur')")
            evaluate("sessionStorage.setItem('aq-token', " + json.dumps(token) + "); location.reload()")
            wait_for("document.body.innerText.includes('Classement') && document.body.innerText.includes('Factorielle')")
            shot("01-accueil")
            click("Résoudre")
            wait_for("document.body.innerText.includes('Espace de code')")
            shot("02-editeur")
            click("Progression")
            wait_for("document.body.innerText.includes('Ma progression') && document.body.innerText.includes('Dernières soumissions')")
            shot("03-progression")
            click("Classement")
            wait_for("document.body.innerText.includes('Votre rang')")
            shot("04-classement")
            ws.close()
        finally:
            process.terminate()
            process.wait(timeout=15)


if __name__ == "__main__":
    main()
