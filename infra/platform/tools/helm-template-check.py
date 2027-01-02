#!/usr/bin/env python3
"""Render every HelmRelease's chart with its values, then dry-run the objects on an API server (FU-T23-2).

    python3 tools/flux-substitute.py prod .substituted
    KUBECTL="kubectl --context kind-x" python3 tools/helm-template-check.py .substituted prod

T23's K2 was a chart render only a running cluster caught: Vector's chart copied a digest into a label, and the API
server refused the DaemonSet. This finds that class before kind: each chart, at its pinned version and with the
values Flux would give it (platform-values substituted), goes through `helm template`, and every object of a kind
the server knows goes through `kubectl apply --dry-run=server`. Helm test hooks are left out, as Flux leaves them. Kinds from CRDs the
server lacks are counted, not checked (the base-layer job applies those for real). The release namespaces are created on that server first, so
use a throwaway cluster. Exit 1 on any render or dry-run failure.
"""
from __future__ import annotations

import json
import os
import shlex
import subprocess
import sys
import tempfile

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render  # noqa: E402


def docs(root: str):
    for d, _, files in os.walk(root):
        for f in sorted(files):
            if f.endswith(".yaml") and f != "kustomization.yaml":
                with open(os.path.join(d, f), encoding="utf-8") as fh:
                    for doc in yaml.safe_load_all(fh):
                        if isinstance(doc, dict):
                            yield doc


def chart_ref(rel: dict, sources: dict) -> list[str]:
    """helm's chart arguments for the release: repository and version, or an OCI reference by digest."""
    spec = rel["spec"]
    if "chartRef" in spec:
        oci = sources[("OCIRepository", spec["chartRef"]["name"])]["spec"]
        return [f"{oci['url']}@{oci['ref']['digest']}"]
    c = spec["chart"]["spec"]
    repo = sources[("HelmRepository", c["sourceRef"]["name"])]["spec"]
    if repo.get("type") == "oci":
        return [f"{repo['url']}/{c['chart']}", "--version", c["version"]]
    return [c["chart"], "--repo", repo["url"], "--version", c["version"]]


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__, file=sys.stderr)
        return 2
    root, env = argv
    kubectl = shlex.split(os.environ.get("KUBECTL", "kubectl"))
    helm = os.environ.get("HELM", "helm")
    kube_version = render.load(env)["versions"]["kubernetes"]
    all_docs = list(docs(root))  # flux-substitute.py's copy of gitops/
    sources = {(d["kind"], d["metadata"]["name"]): d for d in all_docs if d.get("kind") in ("HelmRepository", "OCIRepository")}
    releases = [d for d in all_docs if d.get("kind") == "HelmRelease"]
    # Columns NAME [SHORTNAMES] APIVERSION NAMESPACED KIND: read from the right, as SHORTNAMES may be empty.
    listing = subprocess.run(kubectl + ["api-resources", "--no-headers", "--verbs=create"], check=True, text=True,
                             capture_output=True).stdout
    known = {(cols[-3], cols[-1]) for cols in (line.split() for line in listing.splitlines()) if len(cols) >= 4}
    failed, checked, skipped = [], 0, {}
    with tempfile.TemporaryDirectory() as w:
        for rel in releases:
            name = rel["spec"].get("releaseName", rel["metadata"]["name"])
            ns = rel["spec"].get("targetNamespace", rel["metadata"]["namespace"])
            values = os.path.join(w, f"{ns}-{name}.json")
            with open(values, "w", encoding="utf-8") as f:
                json.dump(rel["spec"].get("values", {}), f)
            r = subprocess.run([helm, "template", name, *chart_ref(rel, sources), "-n", ns, "-f", values,
                                "--kube-version", kube_version, "--skip-tests"], text=True, capture_output=True)
            if r.returncode:
                failed.append(f"{ns}/{name}: helm template: {r.stderr.strip()[-600:]}")
                continue
            subprocess.run(kubectl + ["create", "namespace", ns], capture_output=True)  # exists already: fine
            objects = [o for o in yaml.safe_load_all(r.stdout) if isinstance(o, dict)]
            for o in objects:
                if (o["apiVersion"], o["kind"]) not in known:
                    skipped[o["kind"]] = skipped.get(o["kind"], 0) + 1
                    continue
                o.setdefault("metadata", {}).setdefault("namespace", ns)
                if o["metadata"]["namespace"] != ns:  # a chart may place objects elsewhere (cilium-secrets, kafka)
                    subprocess.run(kubectl + ["create", "namespace", o["metadata"]["namespace"]], capture_output=True)
                # Server-side, as Flux applies: client-side apply's annotation cannot hold CNPG's largest CRDs.
                d = subprocess.run(kubectl + ["apply", "--server-side", "--field-manager=helm-template-check",
                                              "--dry-run=server", "-f", "-"], input=json.dumps(o), text=True,
                                   capture_output=True)
                checked += 1
                if d.returncode:
                    failed.append(f"{ns}/{name}: {o['kind']} {o['metadata'].get('name')}: {d.stderr.strip()[-600:]}")
            print(f"ok: {ns}/{name} rendered, {len(objects)} objects")
    for f in failed:
        print(f"FAIL: {f}")
    print(f"helm-template-check: {len(releases)} releases, {checked} objects dry-run on the server, {len(failed)} "
          f"failure(s); not checked (no CRD on this server): {dict(sorted(skipped.items()))}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
