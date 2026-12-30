"""T19 D11: the edge's checks, run inside the kind cluster from a pod with cloudflared's identity (namespace
cloudflared, label app.kubernetes.io/name=cloudflared), so the gateway sees a pod address as its peer, as behind
the real tunnel. Expected backends are design §4c's table, typed here (never read from the generated routes).

Usage (in the pod): python3 kind-edge-check.py
Env: GW_SVC (the gateway Service), GW_POD (one data-plane copy's IP), APP, VERIFY (the two hostnames),
     GW_PODS (every copy), BODY_KIB (the verifications body limit).
Prints one ok:/FAIL: line per check; exits 1 on any FAIL.
"""
import http.client
import json
import os
import sys
import time

SVC, POD, APP, VER = (os.environ[k] for k in ("GW_SVC", "GW_POD", "APP", "VERIFY"))
BODY_KIB = int(os.environ["BODY_KIB"])
failed = []


def check(ok, what, detail=""):
    print(f"{'ok' if ok else 'FAIL'}: {what}{' - ' + str(detail) if detail and not ok else ''}", flush=True)
    if not ok:
        failed.append(what)


def req(host, method, path, xff=None, body=None, target=None, headers=None):
    h = {"Host": host, **(headers or {})}
    if xff is not None:
        h["X-Forwarded-For"] = xff
    c = http.client.HTTPConnection(target or SVC, 80, timeout=30)
    c.request(method, path, body=body, headers=h)
    r = c.getresponse()
    raw = r.read()
    c.close()
    try:
        return r.status, json.loads(raw)
    except ValueError:
        return r.status, None


def backend(data):  # the echo stand-ins answer with their pod name: <service>-<hash>-<id>
    return data["os"]["hostname"].rsplit("-", 2)[0] if data and "os" in data else None


# AC1 (R27): design 4c, both hosts.
ROUTES = [
    (APP, "/.well-known/themistra-verification-keys", "crypto"), (APP, "/.well-known/openid-configuration", "auth"),
    (APP, "/oauth2/authorize", "auth"), (APP, "/login", "auth"), (APP, "/login/mfa", "auth"), (APP, "/logout", "auth"),
    (APP, "/connect/register", "auth"), (APP, "/userinfo", "auth"), (APP, "/error", "auth"),
    (APP, "/default-ui.css", "auth"), (APP, "/accounts/me", "auth"), (APP, "/admin", "auth"), (APP, "/api-keys/1", "auth"),
    (APP, "/oauth2/token", "auth"), (APP, "/api/v1/invoices", "payment"), (APP, "/api/v1/verifications/x", "payment"),
    (APP, "/app/", "frontend"), (APP, "/app/settings", "frontend"),
    (APP, "/", "landing"), (APP, "/logo.png", "landing"), (APP, "/r/abc", "landing"),
    (VER, "/.well-known/themistra-verification-keys", "crypto"), (VER, "/api/v1/verifications/abc", "payment"),
    (VER, "/", "landing"), (VER, "/logo.png", "landing"), (VER, "/r/abc", "landing"),
]
NOT_ROUTED = [(h, p) for h in (APP, VER) for p in ("/actuator/health", "/actuator/prometheus", "/internal/v1/watches",
                                                    "/nope", "/loginx")] + \
             [(VER, p) for p in ("/login", "/oauth2/token", "/app/", "/accounts/me", "/notifications/x",
                                 "/api/v1/invoices", "/.well-known/openid-configuration")]
n = 0
for host, path, want in ROUTES:
    n += 1
    status, data = req(host, "GET", path, xff=f"198.51.100.{n}")
    check(status == 200 and backend(data) == want, f"{host} {path} -> {want}", (status, backend(data)))
for host, path in NOT_ROUTED:
    status, _ = req(host, "GET", path, xff="198.51.100.250")
    check(status == 404, f"{host} {path} -> 404", status)

# AC2 (R26): per copy, keyed on the rewritten client, the twin and both hosts in one bucket.
ip = "203.0.113.10"
s1, _ = req(VER, "POST", "/api/v1/verifications", xff=ip, body=b"{}", target=POD)
s2, _ = req(VER, "POST", "/api/v1/verifications", xff=ip, body=b"{}", target=POD)
check((s1, s2) == (200, 429), "verifications: one client's second request in its window is refused", (s1, s2))
s3, _ = req(VER, "POST", "/api/v1/verifications/", xff=ip, body=b"{}", target=POD)
check(s3 == 429, "the trailing-slash twin shares the bucket", s3)
s4, _ = req(APP, "POST", "/api/v1/verifications", xff=ip, body=b"{}", target=POD)
check(s4 == 429, "the app host shares it too (OQ-T19-2)", s4)
s5, _ = req(VER, "POST", "/api/v1/verifications", xff="203.0.113.11", body=b"{}", target=POD)
check(s5 == 200, "another client has its own bucket", s5)
s6, _ = req(VER, "GET", "/api/v1/verifications/", xff="203.0.113.12", target=POD)
s7, _ = req(VER, "GET", "/api/v1/verifications/", xff="203.0.113.12", target=POD)
check((s6, s7) == (200, 429), "every method is limited (S1: Exact route, no method split)", (s6, s7))
s8, _ = req(APP, "POST", "/login", xff="203.0.113.13", target=POD)
s9, _ = req(APP, "POST", "/login", xff="203.0.113.13", target=POD)
check((s8, s9) == (200, 429), "login has its own limit", (s8, s9))
# No X-Forwarded-For: keyed on the peer, never an empty (unlimited) key.
a, _ = req(APP, "POST", "/oauth2/token", target=POD)
b, _ = req(APP, "POST", "/oauth2/token", target=POD)
check((a, b) == (200, 429), "a request without X-Forwarded-For is limited on its peer", (a, b))
# Spoofing (R26): what a client put in front of Cloudflare's entry does not choose the bucket.
x, _ = req(VER, "POST", "/api/v1/verifications", xff="9.9.9.1, 203.0.113.20", body=b"{}", target=POD)
y, _ = req(VER, "POST", "/api/v1/verifications", xff="9.9.9.2, 203.0.113.20", body=b"{}", target=POD)
check((x, y) == (200, 429), "a client-supplied X-Forwarded-For prefix does not choose the bucket", (x, y))
# Per copy (C4): the other copy has its own bucket.
others = [p for p in os.environ.get("GW_PODS", "").split() if p != POD]
if others:
    o, _ = req(VER, "POST", "/api/v1/verifications", xff=ip, body=b"{}", target=others[0])
    check(o == 200, "the other copy keeps its own bucket (R26: rates are per copy)", o)

# AC5 (R26): the backend receives the client as X-Real-IP, not what the client claimed.
status, data = req(APP, "GET", "/api/v1/invoices", xff="9.9.9.9, 203.0.113.30", headers={"X-Real-IP": "6.6.6.6"})
check(status == 200 and data["headers"].get("x-real-ip") == "203.0.113.30", "the backend gets X-Real-IP = the client",
      data and data["headers"].get("x-real-ip"))

# AC3 (R26): the body limit on its routes only (never tested at NGINX's 1 MiB default, S1).
big, small = b"x" * (2 * BODY_KIB * 1024), b"x" * (BODY_KIB * 1024 // 2)
st, _ = req(VER, "POST", "/api/v1/verifications", xff="203.0.113.40", body=big)
check(st == 413, f"verifications: {2 * BODY_KIB} KiB refused", st)
st, _ = req(VER, "POST", "/api/v1/verifications", xff="203.0.113.41", body=small)
check(st == 200, f"verifications: {BODY_KIB // 2} KiB accepted", st)
st, _ = req(APP, "POST", "/login", xff="203.0.113.42", body=big)
check(st == 413, f"login: {2 * BODY_KIB} KiB refused", st)
st, _ = req(APP, "POST", "/api/v1/invoices", xff="203.0.113.43", body=big)
check(st == 200, f"an unlimited route takes {2 * BODY_KIB} KiB (the limit is scoped)", st)

# AC3: streaming unbuffered (chunked text/event-stream, the framing SseEmitter uses).
c = http.client.HTTPConnection(SVC, 80, timeout=30)
c.request("GET", "/notifications/stream?n=5&gap=1", headers={"Host": APP})
r = c.getresponse()
arrivals, buf = [], b""
while len(arrivals) < 5:
    chunk = r.read1(4096)
    if not chunk:
        break
    buf += chunk
    while b"\n\n" in buf:
        event, buf = buf.split(b"\n\n", 1)
        if event.startswith(b"data: {"):
            arrivals.append(time.time())
c.close()
gaps = [round(b - a, 2) for a, b in zip(arrivals, arrivals[1:])]
check(len(arrivals) == 5 and all(0.8 < g < 1.5 for g in gaps), "five events arrive one second apart (no buffering)", gaps)

print(f"{'FAIL' if failed else 'PASS'}: {len(failed)} failed", flush=True)
sys.exit(1 if failed else 0)
