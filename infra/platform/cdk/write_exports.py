#!/usr/bin/env python3
"""Write cdk/exports.<env>.json: every cross-stack export, per stack, from synth (T5 D07). Committed, so an added or
removed export shows in review; tests/test_t05_app.py requires the file to equal the synth.

    python3 write_exports.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "tests"))

import harness  # noqa: E402


def path(env: str) -> str:
    return os.path.join(HERE, f"exports.{env}.json")


def render(env: str) -> str:
    return json.dumps(harness.exports(env), indent=2, sort_keys=True) + "\n"


if __name__ == "__main__":
    for env in harness.ENVS:
        with open(path(env), "w", encoding="utf-8") as f:
            f.write(render(env))
        print(f"wrote {path(env)}")
