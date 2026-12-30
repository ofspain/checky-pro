"""T19 D02-D05: the edge's HTTPRoutes and policies, from design §4c's route table and config's gateway_limits.

render.py writes the result to gitops/infrastructure/edge-routes/generated/routes.yaml. One gitops tree serves
every environment, so render refuses environments whose edge settings differ. S1's rules
(drills/2026-12-26-s1-gateway.md) are built in:
- a limited path has its own Exact route (all methods), plus a PathPrefix twin `<path>/`, both under one
  RateLimitPolicy (a shared bucket); each route has its own ClientSettingsPolicy;
- the rate is per gateway copy, the intended rate divided by gateway_copies;
- a RateLimitPolicy's name ends in a hash of its key, so changing the key renames it (NGINX refuses an
  in-place key change and NGF still reports it Programmed).
"""
from __future__ import annotations

import hashlib

# T19 IR01: each policy is its own shared-memory zone inside the data plane's memory limit. NGINX keeps about
# 16 000 IPv4 (8 000 IPv6) client states per MiB and drops the oldest when full, so a flood from many addresses
# costs at most this per limit: 1 MiB x 3 policies, not 10 MiB x 3 = 30 of the copy's 96 MiB.
ZONE = "1m"
KEY = "$binary_remote_addr"  # R26: the rewritten client address, never an empty key
HOSTS = {"app": "${owner_app_hostname}", "verify": "${owner_verification_hostname}"}  # Q6, apps-values
BACKENDS = {  # design 4c "Allowed flows" (and gateway -> crypto for the keys route, T19 G1)
    "auth": ("auth", 8080), "crypto": ("crypto", 8080), "payment": ("payment", 8083),
    "notification": ("notification", 8082), "frontend": ("web", 8080), "landing": ("web", 8080),
}
KEYS_PATH = "/.well-known/themistra-verification-keys"
# design 4c "Routes", per host: (route, [(match type, path)], backend). Unlimited routes; limited paths are added
# from config. A more specific match wins in Gateway API (Exact over prefix, longer prefix over shorter).
ROUTES = {
    "app": [
        ("keys", [("Exact", KEYS_PATH)], "crypto"),
        ("auth", [("PathPrefix", "/oauth2"), ("PathPrefix", "/connect"), ("PathPrefix", "/.well-known"),
                  ("PathPrefix", "/accounts"), ("PathPrefix", "/admin"), ("PathPrefix", "/api-keys"),
                  ("Exact", "/login"), ("PathPrefix", "/login/"), ("Exact", "/logout"), ("Exact", "/userinfo"),
                  ("Exact", "/error"), ("Exact", "/default-ui.css")], "auth"),
        ("api", [("PathPrefix", "/api/v1")], "payment"),
        ("notifications", [("PathPrefix", "/notifications")], "notification"),
        ("spa", [("PathPrefix", "/app")], "frontend"),
        ("landing", [("Exact", "/"), ("Exact", "/logo.png"), ("PathPrefix", "/r")], "landing"),
    ],
    "verify": [
        ("keys", [("Exact", KEYS_PATH)], "crypto"),
        ("verifications", [("Exact", "/api/v1/verifications"), ("PathPrefix", "/api/v1/verifications/")], "payment"),
        ("landing", [("Exact", "/"), ("Exact", "/logo.png"), ("PathPrefix", "/r")], "landing"),
    ],
}
NS = "gateway"
PARENT = {"name": "edge", "namespace": NS}


class EdgeError(Exception):
    pass


def owner_of(host: str, path: str) -> str:
    """The backend design 4c sends `path` to on `host` (longest match among the unlimited routes)."""
    best, backend = -1, None
    for _, matches, b in ROUTES[host]:
        for kind, p in matches:
            if (kind == "Exact" and p == path) or (kind == "PathPrefix" and (path == p.rstrip("/") or path.startswith(p.rstrip("/") + "/"))):
                score = len(p) + (1000 if kind == "Exact" else 0)
                if score > best:
                    best, backend = score, b
    if backend is None:
        raise EdgeError(f"{path} is not routed on the {host} host (design 4c); a limit needs a routed path")
    return backend


def route(name: str, host: str, matches: list[tuple[str, str]], backend: str) -> dict:
    svc, port = backend, BACKENDS[backend][1]
    return {"apiVersion": "gateway.networking.k8s.io/v1", "kind": "HTTPRoute",
            "metadata": {"name": name, "namespace": NS},
            "spec": {"parentRefs": [PARENT], "hostnames": [HOSTS[host]],
                     "rules": [{"matches": [{"path": {"type": t, "value": p}} for t, p in matches],
                                "backendRefs": [{"name": svc, "namespace": BACKENDS[backend][0], "port": port}]}]}}


def key_suffix(key: str) -> str:
    return "k" + hashlib.sha256(key.encode()).hexdigest()[:8]


def documents(edge: dict) -> list[dict]:
    copies, limits = edge["gateway_copies"], edge["gateway_limits"]
    docs, limited, taken = [], {}, set()
    for name, lim in sorted(limits.items()):
        if lim["requests_per_minute"] % copies:
            raise EdgeError(f"edge.gateway_limits.{name}: {lim['requests_per_minute']}/min does not divide by "
                            f"gateway_copies {copies} (R26: each copy gets an equal share)")
        targets = []
        for host in lim["hosts"]:
            backend = owner_of(host, lim["path"])
            for suffix, matches in (("", [("Exact", lim["path"])]), ("-sub", [("PathPrefix", lim["path"] + "/")])):
                taken |= {(host, m) for m in matches}
                rname = f"{host}-{name}{suffix}"
                docs.append(route(rname, host, matches, backend))
                targets.append(rname)
                if "body_kib" in lim:
                    docs.append({"apiVersion": "gateway.nginx.org/v1alpha1", "kind": "ClientSettingsPolicy",
                                 "metadata": {"name": f"{rname}-body", "namespace": NS},
                                 "spec": {"targetRef": {"group": "gateway.networking.k8s.io", "kind": "HTTPRoute",
                                                        "name": rname},
                                          "body": {"maxSize": f"{lim['body_kib']}k"}}})
        limited[name] = targets
        docs.append({"apiVersion": "gateway.nginx.org/v1alpha1", "kind": "RateLimitPolicy",
                     "metadata": {"name": f"{name}-{key_suffix(KEY)}", "namespace": NS},
                     "spec": {"targetRefs": [{"group": "gateway.networking.k8s.io", "kind": "HTTPRoute", "name": t}
                                             for t in targets],
                              "rateLimit": {"rejectCode": 429, "local": {"rules": [
                                  {"key": KEY, "rate": f"{lim['requests_per_minute'] // copies}r/m",
                                   "burst": lim["burst"], "zoneSize": ZONE}]}}}})
    # A limited match leaves the unlimited route that had it: the same match in two routes is settled by age, not
    # by which one carries the limit.
    for host, routes in ROUTES.items():
        for name, matches, backend in routes:
            kept = [m for m in matches if (host, m) not in taken]
            if kept:
                docs.append(route(f"{host}-{name}", host, kept, backend))
    docs.append({"apiVersion": "gateway.nginx.org/v1alpha1", "kind": "ProxySettingsPolicy",
                 "metadata": {"name": "notifications-stream", "namespace": NS},
                 "spec": {"targetRefs": [{"group": "gateway.networking.k8s.io", "kind": "HTTPRoute",
                                          "name": "app-notifications"}],
                          "buffering": {"disable": True},
                          "timeout": {"read": f"{edge['notifications_read_timeout_seconds']}s"}}})
    # Each backend namespace lets the gateway's routes name its Service.
    for ns in sorted({n for n, _ in BACKENDS.values()}):
        docs.append({"apiVersion": "gateway.networking.k8s.io/v1beta1", "kind": "ReferenceGrant",
                     "metadata": {"name": "gateway-routes", "namespace": ns},
                     "spec": {"from": [{"group": "gateway.networking.k8s.io", "kind": "HTTPRoute", "namespace": NS}],
                              "to": [{"group": "", "kind": "Service"}]}})
    return docs
