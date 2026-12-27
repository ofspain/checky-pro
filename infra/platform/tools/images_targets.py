"""Which of the five images a change rebuilds (spec/infra T4, Kimi T4-D06).

Each workload's paths are what its Dockerfile COPYs (a test derives them from the Dockerfile and checks this map
covers them), plus the files that build every image. Usage:
  images_targets.py --all                       every workload
  images_targets.py --changed FILE              FILE lists changed paths, one a line
Prints `matrix=<json>` and `any=<true|false>` lines for $GITHUB_OUTPUT.
"""
import argparse
import json
import re
import sys

REPOSITORY_PREFIX = "themistra"  # ECR repositories are themistra/<workload> (T4-D14; created in task 8)

JAVA_SHARED = ["pom.xml", "services/*/pom.xml"]  # each service Dockerfile copies the root and all four module POMs
WORKLOADS = {
    svc: {"dockerfile": f"services/{svc}/Dockerfile",
          "paths": JAVA_SHARED + [f"services/{svc}/src/**", f"services/{svc}/Dockerfile"]}
    for svc in ("auth", "crypto", "payment", "notification")
}
WORKLOADS["frontend"] = {
    "dockerfile": "frontend/Dockerfile",
    "paths": ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "frontend/**", "libs/ts/api-client/**",
              "infra/local/landing/index.html", "infra/local/landing/logo.png",
              "infra/platform/tools/tests/test_t03_frontend_image.py"],
}
EVERY_IMAGE = [".github/workflows/images.yml", "infra/platform/tools/images_targets.py",
               "infra/platform/tools/images_publish.sh", "infra/platform/tools/images_digests.py",
               "infra/platform/tools/ci-versions.env"]


def glob_regex(pattern):
    out = ""
    i = 0
    while i < len(pattern):
        if pattern.startswith("**", i):
            out += ".*"
            i += 2
        elif pattern[i] == "*":
            out += "[^/]*"
            i += 1
        else:
            out += re.escape(pattern[i])
            i += 1
    return re.compile(out + r"\Z")


def matches(path, patterns):
    return any(glob_regex(p).match(path) for p in patterns)


def all_paths():
    return sorted({p for w in WORKLOADS.values() for p in w["paths"]} | set(EVERY_IMAGE))


def targets(changed):
    if any(matches(f, EVERY_IMAGE) for f in changed):
        return sorted(WORKLOADS)
    return sorted(w for w, spec in WORKLOADS.items() if any(matches(f, spec["paths"]) for f in changed))


def matrix(names):
    return {"include": [{"workload": n, "dockerfile": WORKLOADS[n]["dockerfile"],
                         "repository": f"{REPOSITORY_PREFIX}/{n}"} for n in names]}


def main(argv=None):
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--all", action="store_true")
    g.add_argument("--changed")
    a = ap.parse_args(argv)
    if a.all:
        names = sorted(WORKLOADS)
    else:
        with open(a.changed, encoding="utf-8") as f:
            names = targets([line.strip() for line in f if line.strip()])
    print(f"matrix={json.dumps(matrix(names), separators=(',', ':'))}")
    print(f"any={'true' if names else 'false'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
