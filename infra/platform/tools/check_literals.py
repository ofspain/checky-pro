#!/usr/bin/env python3
"""Fail if a value that lives in config is typed again in a hand-written source file (R35; Kimi T2-D02).

The registry is tools/generated/config-literals.<env>.json, written by render.py. Scanned: cdk/, ansible/, gitops/,
cloudflare/, policy/ (sources only: generated/, vendored/ and test fixtures are exempt). Comments are stripped before matching,
because the check is about what a file does, not what it says (a comment may cite a version).

    python3 check_literals.py [--root DIR]
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys

PLATFORM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_DIRS = ["cdk", "ansible", "gitops", "cloudflare", "policy"]
# vendored/: third-party files kept byte for byte, pinned by a sha256 in config (T19: Gateway API CRDs).
EXEMPT_PARTS = {"generated", "vendored", "fixtures", "cdk.out", "node_modules", ".venv", "__pycache__"}
COMMENT = {".py": "#", ".yaml": "#", ".yml": "#", ".toml": "#", ".cfg": "#", ".rego": "#", ".sh": "#",
           ".conf": "#", ".json": None, ".j2": "#", ".tf": "#"}


def strip_comments(text: str, marker: str | None) -> str:
    if marker is None:
        return text
    out = []
    for line in text.splitlines():
        # A marker inside quotes is kept; this is a line scanner, not a parser, so it errs towards matching.
        in_s = in_d = False
        cut = len(line)
        for i, ch in enumerate(line):
            if ch == "'" and not in_d:
                in_s = not in_s
            elif ch == '"' and not in_s:
                in_d = not in_d
            elif line.startswith(marker, i) and not in_s and not in_d and (i == 0 or line[i - 1] in " \t"):
                cut = i
                break
        out.append(line[:cut])
    return "\n".join(out)


def registry(root: str) -> set[str]:
    lits: set[str] = set()
    for path in glob.glob(os.path.join(root, "tools", "generated", "config-literals.*.json")):
        with open(path, encoding="utf-8") as f:
            lits.update(json.load(f)["literals"])
    if not lits:
        raise SystemExit("check_literals: no registry; run tools/render.py first")
    return lits


def scan(root: str) -> list[str]:
    lits = registry(root)
    # T12: an optional leading "v" too, as release tags and URLs spell a version (v2.4.4); without it the word-character
    # lookbehind hid every such copy.
    pattern = re.compile("|".join(rf"(?<![\w.])v?{re.escape(x)}(?![\w.])" for x in sorted(lits, key=len, reverse=True)))
    hits = []
    for d in SOURCE_DIRS:
        for dirpath, dirs, files in os.walk(os.path.join(root, d)):
            dirs[:] = [x for x in dirs if x not in EXEMPT_PARTS]
            for name in files:
                ext = os.path.splitext(name)[1]
                if ext not in COMMENT:
                    continue
                path = os.path.join(dirpath, name)
                with open(path, encoding="utf-8") as f:
                    text = strip_comments(f.read(), COMMENT[ext])
                for n, line in enumerate(text.splitlines(), 1):
                    for m in pattern.finditer(line):
                        hits.append(f"{os.path.relpath(path, root)}:{n}: {m.group(0)} is in config; read it from there")
    return hits


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=PLATFORM)
    a = ap.parse_args(argv)
    hits = scan(a.root)
    for h in hits:
        print(h, file=sys.stderr)
    print(f"check_literals: {len(hits)} duplicated value(s)")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
