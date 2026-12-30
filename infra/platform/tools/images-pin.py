#!/usr/bin/env python3
"""Record pushed image digests in config/<env>.yaml's images: block (T22 D03), then rerender.

    python3 tools/images-pin.py rehearsal auth=sha256:<64 hex> payment=sha256:<64 hex>

The digest is the one images.yml printed for the push (or `docker buildx imagetools inspect`). Only the named
lines change; the file's comments stay (the renderer never writes config). Refused: a workload images.yml does
not push, a value that is not sha256:<64 hex>, and an images: block that is not one line per workload.
"""
from __future__ import annotations

import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import images_targets  # noqa: E402
import render  # noqa: E402

DIGEST = re.compile(r"sha256:[0-9a-f]{64}")


def pin(text: str, digests: dict[str, str]) -> str:
    block = re.search(r"(?m)^images:.*\n((?:  .*\n)+)", text)
    if not block:
        raise ValueError("no images: block")
    body = block.group(1)
    for w, d in digests.items():
        if w not in images_targets.WORKLOADS:
            raise ValueError(f"{w} is not a workload images.yml pushes")
        if not DIGEST.fullmatch(d):
            raise ValueError(f"{w}: {d!r} is not sha256:<64 hex>")
        body, n = re.subn(rf"(?m)^(  {re.escape(w)}: *)(null|sha256:[0-9a-f]{{64}})", rf"\g<1>{d}", body)
        if n != 1:
            raise ValueError(f"images.{w} is not one line in the images: block")
    return text[:block.start(1)] + body + text[block.end(1):]


def main(argv: list[str]) -> int:
    if len(argv) < 2 or not all("=" in a for a in argv[1:]):
        print(__doc__, file=sys.stderr)
        return 2
    path = os.path.join(render.CONFIG, f"{argv[0]}.yaml")
    try:
        with open(path, encoding="utf-8") as f:
            text = pin(f.read(), dict(a.split("=", 1) for a in argv[1:]))
    except (OSError, ValueError) as e:
        print(f"images-pin: {e}", file=sys.stderr)
        return 1
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    try:
        render.load(argv[0])  # the schema still holds
    except render.RenderError as e:
        print(f"images-pin: {e}", file=sys.stderr)
        return 1
    print(f"images-pin: {', '.join(argv[1:])} in config/{argv[0]}.yaml; now run tools/render.py and commit both")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
