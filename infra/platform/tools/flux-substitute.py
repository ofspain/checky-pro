#!/usr/bin/env python3
"""Copy gitops/ to OUT with an environment's platform-values substituted, as Flux's postBuild will (T22).

    python3 tools/flux-substitute.py prod .substituted

The manifest checks (kubeconform, kube-linter, conftest) read the copy: a number Flux substitutes, such as a
Deployment's replicas, is a string in git and an integer only after substitution. Only the rendered platform-values
are known offline; a variable from platform-outputs (deploy outputs) or apps-values (owner values, image digests)
stays as written, and every one of those is a string field. A resource annotated
kustomize.toolkit.fluxcd.io/substitute: disabled is copied as it is, as Flux leaves it.
"""
from __future__ import annotations

import os
import re
import shutil
import sys

import yaml

PLATFORM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VAR = re.compile(r"\$\{([a-z][a-z0-9_]*)\}")
DISABLED = ("kustomize.toolkit.fluxcd.io/substitute", "disabled")


def values(env: str) -> dict[str, str]:
    path = os.path.join(PLATFORM, "gitops", "clusters", env, "generated", "platform-values.yaml")
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)["data"]


def substitute(text: str, known: dict[str, str]) -> str:
    out = []
    for doc in re.split(r"(?m)^---\s*$", text):
        parsed = yaml.safe_load(doc) if doc.strip() else None
        ann = (parsed or {}).get("metadata", {}).get("annotations") or {} if isinstance(parsed, dict) else {}
        if ann.get(DISABLED[0]) == DISABLED[1]:
            out.append(doc)
        else:
            out.append(VAR.sub(lambda m: known.get(m.group(1), m.group(0)), doc))
    return "---".join(out)


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__, file=sys.stderr)
        return 2
    env, out = argv
    known = values(env)
    src = os.path.join(PLATFORM, "gitops")
    if os.path.exists(out):
        shutil.rmtree(out)
    for root, _, files in os.walk(src):
        for name in files:
            rel = os.path.relpath(os.path.join(root, name), src)
            dest = os.path.join(out, rel)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(os.path.join(root, name), encoding="utf-8") as f:
                text = f.read()
            with open(dest, "w", encoding="utf-8") as f:
                f.write(substitute(text, known) if name.endswith(".yaml") else text)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
