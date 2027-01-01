import base64
import json
import os
from pathlib import Path
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[2]
SUITES = json.loads((ROOT / "submission-service" / "suites.json").read_text(encoding="utf-8"))
RUNNER = ROOT / "submission-runner" / "runner.py"

SOLUTIONS = {
    ("Factorielle", "python"): """
def solve(s):
    n = int(s)
    return 1 if n < 2 else n * solve(str(n - 1))
""",
    ("Factorielle", "javascript"): """
function solve(s) { const n = Number(s); return n < 2 ? 1 : n * solve(String(n - 1)); }
""",
    ("Parcours en profondeur", "python"): """
import json
def solve(s):
    graph = json.loads(s)
    neighbors = {}
    for a, b in graph["edges"]:
        neighbors.setdefault(a, []).append(b)
        neighbors.setdefault(b, []).append(a)
    visited, order = set(), []
    def visit(node):
        if node in visited:
            return
        visited.add(node)
        order.append(node)
        for neighbor in sorted(neighbors.get(node, [])):
            visit(neighbor)
    visit(graph["start"])
    return order
""",
    ("Parcours en profondeur", "javascript"): """
function solve(s) {
    const graph = JSON.parse(s), neighbors = new Map(), visited = new Set(), order = [];
    for (const [a,b] of graph.edges) {
        if (!neighbors.has(a)) neighbors.set(a, []);
        if (!neighbors.has(b)) neighbors.set(b, []);
        neighbors.get(a).push(b); neighbors.get(b).push(a);
    }
    function visit(node) {
        if (visited.has(node)) return;
        visited.add(node); order.push(node);
        for (const next of (neighbors.get(node) || []).sort((a,b) => a-b)) visit(next);
    }
    visit(graph.start); return order;
}
""",
    ("Hauteur d'un arbre", "python"): """
import json
def solve(s):
    nodes = json.loads(s)
    if not nodes or nodes[0] is None:
        return 0
    queue, i, head, height = [1], 1, 0, 1
    while head < len(queue) and i < len(nodes):
        depth = queue[head]
        head += 1
        for child in nodes[i:i+2]:
            if child is not None:
                queue.append(depth + 1)
                height = max(height, depth + 1)
        i += 2
    return height
""",
    ("Hauteur d'un arbre", "javascript"): """
function solve(s) {
    const nodes = JSON.parse(s);
    if (!nodes.length || nodes[0] === null) return 0;
    const queue = [1]; let i = 1, head = 0, height = 1;
    while (head < queue.length && i < nodes.length) {
        const depth = queue[head++];
        for (const child of nodes.slice(i, i + 2)) {
            if (child !== null) { queue.push(depth + 1); height = Math.max(height, depth + 1); }
        }
        i += 2;
    }
    return height;
}
""",
}


def encoded(value):
    return base64.b64encode(value.encode()).decode()


@pytest.mark.parametrize("title,language", SOLUTIONS.keys())
def test_reference_solution_passes_every_case(title, language):
    cases = SUITES[title]
    env = dict(os.environ, LANGUAGE=language, CODE_B64=encoded(SOLUTIONS[title, language]),
               INPUTS_B64=encoded(json.dumps([case["input"] for case in cases])))
    output = subprocess.check_output([sys.executable, str(RUNNER)], env=env, text=True)
    assert json.loads(output) == {"results": [case["expected"] for case in cases]}
