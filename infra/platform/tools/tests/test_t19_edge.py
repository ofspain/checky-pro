"""T19: the edge's routes and limits. Expected values come from design §4c's text and config, never from tools/edge.py.

Routes are resolved here with Gateway API's own matching (Exact before PathPrefix, the longest prefix by path
segment), over the generated HTTPRoutes, and compared with what design §4c's table sends each probe path to.
A `/x/*` or `/x*` pattern in the design is read as a segment prefix: `/app*` covers `/app` and `/app/…`, not
`/appx` (S1 measured `/loginx` → 404 and accepted it).
"""
from __future__ import annotations

import hashlib
import os
import re
import unittest

import yaml

PLATFORM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO = os.path.dirname(os.path.dirname(PLATFORM))
ROUTES = os.path.join(PLATFORM, "gitops", "infrastructure", "edge-routes", "generated", "routes.yaml")
HOSTS = {"app": "${owner_app_hostname}", "verify": "${owner_verification_hostname}"}
BACKEND_WORDS = {"crypto": "crypto", "auth": "auth", "payment": "payment", "notification": "notification",
                 "frontend": "frontend", "landing": "landing", "404": None}


def design_table() -> dict[str, list[tuple[str, str, str | None]]]:
    """{host: [(kind, path, backend)]} from the two code blocks under design §4c "Routes"."""
    with open(os.path.join(REPO, "spec", "infra", "design.md"), encoding="utf-8") as f:
        section = re.search(r"### Routes.*?(?=\n### )", f.read(), re.S).group(0)
    blocks = re.findall(r"```\n(.*?)```", section, re.S)
    assert len(blocks) == 2, len(blocks)
    table = {}
    for host, block in zip(("app", "verify"), blocks):
        rows, carried = [], ""
        for line in block.strip().splitlines():
            if "->" not in line:  # a row wrapped onto the next line (auth's)
                carried += " " + line
                continue
            left, right = line.rsplit("->", 1)
            left, carried = carried + " " + left, ""
            word = right.split()[0].split(":")[0]
            backend = BACKEND_WORDS["404" if word == "404" else ("landing" if word == "landing" else word)]
            if left.strip().startswith("anything else"):
                continue
            for tok in re.sub(r"\(.*?\)", "", left).split():
                if tok.endswith("/*"):
                    rows.append(("prefix", tok[:-2], backend))
                elif tok.endswith("*"):
                    rows.append(("prefix", tok[:-1], backend))
                else:
                    rows.append(("exact", tok, backend))
        table[host] = rows
    return table


def design_backend(rows, path):
    best = None
    for kind, p, backend in rows:
        if kind == "exact" and path == p:
            return backend
        if kind == "prefix" and (path.startswith(p + "/") or path == p) and (best is None or len(p) > best[0]):
            best = (len(p), backend)
    return best[1] if best else None


def routes():
    with open(ROUTES, encoding="utf-8") as f:
        return [d for d in yaml.safe_load_all(f) if d]


def gateway_backend(docs, host, path):
    """Gateway API matching over the generated HTTPRoutes for one hostname."""
    best = None
    for d in docs:
        if d["kind"] != "HTTPRoute" or HOSTS[host] not in d["spec"]["hostnames"]:
            continue
        for rule in d["spec"]["rules"]:
            for m in rule["matches"]:
                t, p = m["path"]["type"], m["path"]["value"]
                if t == "Exact" and path == p:
                    score = (2, len(p))
                elif t == "PathPrefix":
                    segs, want = [s for s in p.split("/") if s], [s for s in path.split("/") if s]
                    if want[:len(segs)] != segs or (p.endswith("/") and len(p) > 1 and not path.startswith(p)):
                        continue
                    score = (1, len(p))
                else:
                    continue
                if best is None or score > best[0]:
                    best = (score, rule["backendRefs"][0]["name"])
    return best[1] if best else None


def probes(rows):
    out = set()
    for kind, p, _ in rows:
        out.add(p if p else "/")
        if kind == "prefix":
            out.add(p + "/x")
    return out | {"/actuator/health", "/actuator/prometheus", "/internal/v1/x", "/loginx", "/nope",
                  "/.well-known/themistra-verification-keys/x"}


def config(env):
    with open(os.path.join(PLATFORM, "config", f"{env}.yaml"), encoding="utf-8") as f:
        return yaml.safe_load(f)


class RoutesTest(unittest.TestCase):
    def test_the_design_table_parses(self):  # pin the parse itself
        t = design_table()
        self.assertEqual(design_backend(t["app"], "/.well-known/themistra-verification-keys"), "crypto")
        self.assertEqual(design_backend(t["app"], "/.well-known/openid-configuration"), "auth")
        self.assertEqual(design_backend(t["verify"], "/login"), None)
        self.assertGreater(len(t["app"]), 20)

    def test_every_probe_reaches_what_the_design_says(self):
        docs, table = routes(), design_table()
        all_probes = probes(table["app"]) | probes(table["verify"])
        for host in ("app", "verify"):
            for path in sorted(all_probes):
                with self.subTest(host=host, path=path):
                    self.assertEqual(gateway_backend(docs, host, path), design_backend(table[host], path))

    def test_actuator_and_internal_never_routed(self):  # R27
        docs = routes()
        for host in ("app", "verify"):
            for path in ("/actuator/health", "/internal/v1/watches", "/api/v1/internal/x"):
                with self.subTest(host=host, path=path):
                    got = gateway_backend(docs, host, path)
                    self.assertIn(got, (None, "payment") if path.startswith("/api/v1") else (None,))

    def test_backends_are_granted(self):  # cross-namespace backendRefs need a ReferenceGrant in each namespace
        docs = routes()
        used = {r["namespace"] for d in docs if d["kind"] == "HTTPRoute" for rule in d["spec"]["rules"]
                for r in rule["backendRefs"]}
        granted = {d["metadata"]["namespace"] for d in docs if d["kind"] == "ReferenceGrant"}
        self.assertEqual(used, granted)


class LimitsTest(unittest.TestCase):
    def test_policies_are_config_divided_by_copies(self):  # R26
        docs = routes()
        edge = config("prod")["edge"]
        rl = {d["metadata"]["name"].rsplit("-k", 1)[0]: d for d in docs if d["kind"] == "RateLimitPolicy"}
        self.assertEqual(set(rl), set(edge["gateway_limits"]))
        for name, lim in edge["gateway_limits"].items():
            with self.subTest(name):
                rule = rl[name]["spec"]["rateLimit"]["local"]["rules"]
                self.assertEqual(rule, [{"key": "$binary_remote_addr",
                                         "rate": f"{lim['requests_per_minute'] // edge['gateway_copies']}r/m",
                                         "burst": lim["burst"], "zoneSize": "1m"}])
                # the limited path and its twin on every host named, all under this one policy (S1: one bucket)
                targets = {t["name"] for t in rl[name]["spec"]["targetRefs"]}
                for host in lim["hosts"]:
                    for path in (lim["path"], lim["path"] + "/x"):
                        owner = [d["metadata"]["name"] for d in docs if d["kind"] == "HTTPRoute"
                                 and HOSTS[host] in d["spec"]["hostnames"]
                                 and gateway_route(docs, host, path) == d["metadata"]["name"]]
                        self.assertEqual(len(owner), 1, (host, path))
                        self.assertIn(owner[0], targets, (host, path))

    def test_body_limits(self):
        docs = routes()
        bodies = {d["spec"]["targetRef"]["name"]: d["spec"]["body"]["maxSize"] for d in docs
                  if d["kind"] == "ClientSettingsPolicy"}
        for name, lim in config("prod")["edge"]["gateway_limits"].items():
            for host in lim["hosts"]:
                for path in (lim["path"], lim["path"] + "/x"):
                    with self.subTest(name=name, host=host, path=path):
                        self.assertEqual(bodies[gateway_route(docs, host, path)], f"{lim['body_kib']}k")

    def test_a_key_change_renames_the_policy(self):  # S1: NGINX refuses an in-place key change
        for d in routes():
            if d["kind"] == "RateLimitPolicy":
                key = d["spec"]["rateLimit"]["local"]["rules"][0]["key"]
                with self.subTest(d["metadata"]["name"]):
                    self.assertTrue(d["metadata"]["name"].endswith("-k" + hashlib.sha256(key.encode()).hexdigest()[:8]))

    def test_the_app_host_cannot_bypass_the_verifications_limit(self):  # OQ-T19-2
        self.assertIn("app", config("prod")["edge"]["gateway_limits"]["verifications"]["hosts"])

    def test_streaming_route_unbuffered_for_an_hour(self):  # design 4c
        docs = routes()
        ps = [d for d in docs if d["kind"] == "ProxySettingsPolicy"]
        self.assertEqual(len(ps), 1)
        self.assertEqual([t["name"] for t in ps[0]["spec"]["targetRefs"]], [gateway_route(docs, "app", "/notifications/x")])
        self.assertEqual(ps[0]["spec"]["buffering"], {"disable": True})
        self.assertGreaterEqual(int(ps[0]["spec"]["timeout"]["read"].rstrip("s")), 3600)


def gateway_route(docs, host, path):
    """The name of the HTTPRoute that wins `path` on `host`."""
    best = None
    for d in docs:
        if d["kind"] != "HTTPRoute" or HOSTS[host] not in d["spec"]["hostnames"]:
            continue
        for m in d["spec"]["rules"][0]["matches"]:
            t, p = m["path"]["type"], m["path"]["value"]
            if t == "Exact" and path == p:
                score = (2, len(p))
            elif t == "PathPrefix" and [s for s in path.split("/") if s][:len([s for s in p.split("/") if s])] == [s for s in p.split("/") if s] \
                    and not (p.endswith("/") and not path.startswith(p)):
                score = (1, len(p))
            else:
                continue
            if best is None or score > best[0]:
                best = (score, d["metadata"]["name"])
    return best[1] if best else None


class VendoredTest(unittest.TestCase):
    def test_gateway_api_crds_are_the_pinned_release(self):
        with open(os.path.join(PLATFORM, "gitops", "infrastructure", "edge-gateway", "vendored", "gateway-api.yaml"), "rb") as f:
            lines = f.read().split(b"\n")
        body = b"\n".join(lines[3:])  # after the three-line provenance header
        self.assertEqual("sha256:" + hashlib.sha256(body).hexdigest(), config("prod")["versions"]["gateway_api_sha256"])


if __name__ == "__main__":
    unittest.main()
