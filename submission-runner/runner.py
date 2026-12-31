import base64
import json
import os
import subprocess

PYTHON_WRAPPER = """
import contextlib, io, json, sys
payload = json.load(sys.stdin)
scope = {}
with contextlib.redirect_stdout(io.StringIO()):
    exec(compile(payload["code"], "<submission>", "exec"), scope)
    result = scope["solve"](payload["input"])
sys.stdout.write(json.dumps(result, allow_nan=False))
"""

JS_WRAPPER = """
const fs = require('fs');
const payload = JSON.parse(fs.readFileSync(0, 'utf8'));
const quiet = { log() {}, warn() {}, error() {}, info() {} };
const solve = new Function('console', '"use strict";\\n' + payload.code + '; return solve;')(quiet);
const result = solve(payload.input);
process.stdout.write(JSON.stringify(result));
"""


def main():
    language = os.environ["LANGUAGE"]
    code = base64.b64decode(os.environ["CODE_B64"]).decode()
    inputs = json.loads(base64.b64decode(os.environ["INPUTS_B64"]))
    command = ["python", "-I", "-c", PYTHON_WRAPPER] if language == "python" else ["node", "-e", JS_WRAPPER]
    results = []
    try:
        for value in inputs:
            process = subprocess.run(
                command, input=json.dumps({"code": code, "input": value}),
                text=True, capture_output=True, timeout=2, env={"PATH": os.environ["PATH"]},
            )
            if process.returncode:
                return {"error": "ExecutionError"}
            results.append(json.loads(process.stdout))
        return {"results": results}
    except subprocess.TimeoutExpired:
        return {"error": "TimeLimitExceeded"}
    except (ValueError, KeyError, OSError):
        return {"error": "ExecutionError"}


if __name__ == "__main__":
    print(json.dumps(main()))
