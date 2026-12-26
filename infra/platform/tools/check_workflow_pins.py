#!/usr/bin/env python3
"""Fail unless every action in the given workflows is pinned to a full commit SHA and every container image to a
digest (Kimi T2-D04). Tags move; a SHA or digest does not.

    python3 check_workflow_pins.py .github/workflows/infra.yml [...]
"""
from __future__ import annotations

import re
import sys

import yaml

ACTION = re.compile(r"^[\w.-]+/[\w.-]+(/[\w./-]+)?@[0-9a-f]{40}$")
IMAGE = re.compile(r"^[\w./:-]+@sha256:[0-9a-f]{64}$")


def walk(node, path=""):
    if isinstance(node, dict):
        for k, v in node.items():
            yield from walk(v, f"{path}.{k}" if path else str(k))
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from walk(v, f"{path}[{i}]")
    else:
        yield path, node


def problems(path: str) -> list[str]:
    with open(path, encoding="utf-8") as f:
        text = f.read()
    doc = yaml.safe_load(text)
    out = []
    for where, value in walk(doc):
        key = where.rsplit(".", 1)[-1]
        if key == "uses" and isinstance(value, str):
            if value.startswith("./"):
                continue
            target = value[len("docker://"):] if value.startswith("docker://") else None
            if target is not None and not IMAGE.match(target):
                out.append(f"{path}: {where}: {value} is not pinned to a digest")
            elif target is None and not ACTION.match(value):
                out.append(f"{path}: {where}: {value} is not pinned to a 40-character commit SHA")
        if key == "image" and isinstance(value, str) and not IMAGE.match(value):
            out.append(f"{path}: {where}: image {value} is not pinned to a digest")
    # Images used inside run: steps come from ci-versions.env by name; a literal image in a run line is refused.
    for n, raw in enumerate(text.splitlines(), 1):
        line = re.sub(r"(^|\s)#.*$", "", raw)  # comments say, they do not run
        if re.search(r"docker run\b", line) and not re.search(r"\$\{?\w+_IMAGE\}?|\$\{\{\s*env\.\w+_IMAGE\s*\}\}", line):
            out.append(f"{path}:{n}: docker run without a pinned *_IMAGE variable")
    return out


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__, file=sys.stderr)
        return 2
    found = [p for f in argv for p in problems(f)]
    for p in found:
        print(p, file=sys.stderr)
    print(f"check_workflow_pins: {len(found)} unpinned reference(s) in {len(argv)} file(s)")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
