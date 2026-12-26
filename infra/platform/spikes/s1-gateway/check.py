"""S1 assertions, run inside the cluster so the gateway sees a pod address as the peer (as behind cloudflared).

Usage: python check.py <variant a|b> <role main|untrusted>
Env: GW_SVC (gateway Service host), GW_POD (IP of ONE gateway copy, for per-client tests).
Prints one PASS/FAIL/INFO line per check; exits 1 if any FAIL.
"""
import http.client, json, os, sys, time

VARIANT, ROLE = sys.argv[1], sys.argv[2]
SVC, POD = os.environ["GW_SVC"], os.environ["GW_POD"]
PODS = os.environ.get("GW_PODS", POD).split()
APP, VER = "app.example.test", "verify.example.test"
failed = []


def say(ok, name, detail=""):
    tag = "INFO" if ok is None else ("PASS" if ok else "FAIL")
    if ok is False:
        failed.append(name)
    print(f"{tag} [{VARIANT}/{ROLE}] {name}{' — ' + detail if detail else ''}", flush=True)


def req(host, method, path, client_ip=None, xff=None, body=None, target=None):
    """One request on a NEW connection (so the Service picks a copy afresh). Returns (status, json-or-None, headers)."""
    h = {"Host": host}
    if client_ip is not None:
        if VARIANT == "a":
            h["CF-Connecting-IP"] = client_ip
        else:
            h["X-Forwarded-For"] = client_ip
    if xff is not None:
        h["X-Forwarded-For"] = xff
    c = http.client.HTTPConnection(target or SVC, 80, timeout=30)
    c.request(method, path, body=body, headers=h)
    r = c.getresponse()
    raw = r.read()
    c.close()
    try:
        data = json.loads(raw)
    except ValueError:
        data = None
    return r.status, data, dict(r.getheaders())


def backend(data):
    host = (data or {}).get("os", {}).get("hostname", "")
    return host.rsplit("-", 2)[0] if host.count("-") >= 2 else host


seq = [0]


def ip():
    """A fresh client address per check, so buckets never leak between checks."""
    seq[0] += 1
    return f"198.51.{100 + {'a': 0, 'b': 10}[VARIANT] + (50 if ROLE == 'untrusted' else 0)}.{seq[0]}"


def ac1_routes():
    cases = [
        (APP, "GET", "/oauth2/authorize", "auth"), (APP, "GET", "/connect/logout", "auth"),
        (APP, "GET", "/login", "auth"), (APP, "GET", "/logout", "auth"), (APP, "GET", "/userinfo", "auth"),
        (APP, "GET", "/error", "auth"), (APP, "GET", "/default-ui.css", "auth"),
        (APP, "GET", "/.well-known/openid-configuration", "auth"),
        (APP, "GET", "/.well-known/themistra-verification-keys", "crypto"),
        (APP, "GET", "/accounts/me", "auth"), (APP, "GET", "/admin/accounts", "auth"), (APP, "GET", "/api-keys", "auth"),
        (APP, "GET", "/api/v1/invoices", "payment"), (APP, "GET", "/app/home", "frontend"),
        (APP, "GET", "/", "landing"), (APP, "GET", "/logo.png", "landing"), (APP, "GET", "/r/abc", "landing"),
        (VER, "GET", "/.well-known/themistra-verification-keys", "crypto"),
        (VER, "GET", "/api/v1/verifications/abc", "payment"), (VER, "GET", "/", "landing"),
        (VER, "GET", "/r/abc", "landing"),
        # the app host sends all of /api/v1/* to payment (design 4c), verifications included
        (APP, "GET", "/api/v1/verifications/abc", "payment"),
    ]
    for host, method, path, want in cases:
        st, data, _ = req(host, method, path, client_ip=ip())
        got = backend(data)
        say(st == 200 and got == want, f"AC1 route {host}{path} -> {want}", f"status {st}, answered by {got!r}")
    for host, path in [(APP, "/actuator/health"), (APP, "/actuator/prometheus"), (APP, "/internal/v1/attest"),
                       (APP, "/internal/v1/watches"), (APP, "/internal/foo"), (APP, "/nope"), (APP, "/loginx"),
                       (VER, "/api/v1/invoices"), (VER, "/oauth2/token"), (VER, "/actuator/health"),
                       (VER, "/internal/foo"), (VER, "/notifications/foo"), (VER, "/app/"), (VER, "/login"),
                       (VER, "/accounts/me")]:
        st, data, _ = req(host, "GET", path, client_ip=ip())
        say(st == 404, f"AC1 unrouted {host}{path} -> 404", f"status {st}, answered by {backend(data)!r}")


def post_ver(client_ip, target, xff=None, body=b"{}"):
    return req(VER, "POST", "/api/v1/verifications", client_ip=client_ip, xff=xff, body=body, target=target)[0]


def ac2_buckets():
    one = POD  # a single copy: per-client behaviour without the Service's choice of copy in the way
    a, b = ip(), ip()
    s = [post_ver(a, one), post_ver(a, one), post_ver(b, one)]
    say(s == [200, 429, 200], "AC2 two clients, one copy: separate buckets", f"statuses {s}")
    if True:  # both variants: Cloudflare sends IPv6 client addresses in either header
        v6a, v6b = f"2001:db8::{VARIANT}{seq[0]}a", f"2001:db8::{VARIANT}{seq[0]}b"
        s6 = [post_ver(v6a, one), post_ver(v6a, one), post_ver(v6b, one)]
        say(s6 == [200, 429, 200], "AC2 IPv6 client values: separate buckets", f"statuses {s6}")
    time.sleep(6.5)
    st = post_ver(a, one)
    say(st == 200, "AC2 refill after 6 s (10r/m, burst 0)", f"status {st}")
    # AC2b: through the Service, 50 new connections in under 6 s. Per-copy limits admit one request per copy.
    c = ip()
    sts = [post_ver(c, None) for _ in range(50)]
    ok = sts.count(200)
    say(ok == len(PODS), f"AC2b 50 fast requests through the Service, one client: one accepted per copy ({len(PODS)})",
        f"{ok} accepted")
    # GET on the limited exact path shares the route, so it is limited too (R25 at Cloudflare is POST only).
    g = ip()
    gs = [req(VER, "GET", "/api/v1/verifications", client_ip=g, target=one)[0] for _ in range(2)]
    say(None, "AC2 GET /api/v1/verifications on the limited route", f"statuses {gs} -> {'limited' if 429 in gs else 'not limited'}")
    # The trailing-slash path goes through the prefix route: it must be limited as well (Phase 11 T03).
    t = ip()
    ts = [req(VER, "POST", "/api/v1/verifications/", client_ip=t, body=b"{}", target=one)[0] for _ in range(2)]
    say(ts == [200, 429], "AC2 POST /api/v1/verifications/ (trailing slash) is limited", f"statuses {ts}")
    u = ip()
    shared = [post_ver(u, one), req(VER, "POST", "/api/v1/verifications/x", client_ip=u, body=b"{}", target=one)[0]]
    say(None, "AC2 exact and prefix routes share one bucket", f"statuses {shared} -> {'shared' if shared[1] == 429 else 'separate'}")
    # AC2c: the /login bucket is independent of the verifications bucket for the same client.
    d = ip()
    post_ver(d, one); post_ver(d, one)
    l1 = req(APP, "POST", "/login", client_ip=d, body=b"x", target=one)[0]
    l2 = req(APP, "POST", "/login", client_ip=d, body=b"x", target=one)[0]
    say(l1 == 200 and l2 == 429, "AC2c /login has its own bucket and its own rate", f"login statuses {[l1, l2]}")
    s0 = [post_ver(None, one) for _ in range(3)]
    if VARIANT == "a":
        # Kept as INFO: this empty-key bypass is why variant a is unfit for production (handoff).
        say(None, "AC2d requests with NO CF-Connecting-IP (empty key)", f"statuses {s0} "
            f"-> {'not limited' if s0.count(200) == 3 else 'limited'}")
    else:
        say(None, "AC2d requests with NO X-Forwarded-For (keyed on the peer)", f"statuses {s0} "
            f"-> {'limited' if 429 in s0 else 'not limited'}")


def ac3_spoofing():
    if VARIANT == "a":
        e = ip()
        s = [post_ver(e, POD, xff="203.0.113.1"), post_ver(e, POD, xff="203.0.113.2")]
        say(s == [200, 429], "AC3a a client-supplied X-Forwarded-For does not choose the bucket", f"statuses {s}")
    else:
        # main = trusted peer; untrusted = a second pod not in trustedAddresses
        x, y = ip(), ip()
        s = [post_ver(x, POD), post_ver(y, POD)]
        if ROLE == "main":
            say(s == [200, 200], "AC3b trusted peer: the X-Forwarded-For value is the client", f"statuses {s}")
        else:
            say(s == [200, 429], "AC3b untrusted peer: keyed on the peer whatever its X-Forwarded-For says",
                f"statuses {s}")
    if VARIANT == "b" and ROLE == "main":
        z = ip()
        h = {"Host": VER, "X-Forwarded-For": z, "X-Real-IP": "203.0.113.77"}
        c = http.client.HTTPConnection(POD, 80, timeout=30)
        c.request("GET", "/api/v1/verifications/xri", headers=h)
        r = c.getresponse(); d = json.loads(r.read()); c.close()
        seen = (d.get("headers") or {}).get("x-real-ip")
        say(seen == z, "AC3b a client-sent X-Real-IP is replaced by the rewritten client address", f"backend saw {seen!r}")
        sts, z = [], ip()  # a fresh client: the GET above spent z's bucket (the prefix route shares it)
        for spoof in ("203.0.113.78", "203.0.113.79"):
            c = http.client.HTTPConnection(POD, 80, timeout=30)
            c.request("POST", "/api/v1/verifications", body=b"{}",
                      headers={"Host": VER, "X-Forwarded-For": z, "X-Real-IP": spoof})
            r = c.getresponse(); r.read(); c.close(); sts.append(r.status)
        say(sts == [200, 429], "AC3b a client-sent X-Real-IP does not choose the bucket", f"statuses {sts}")
    # An unlimited path, so the probe is never refused by a bucket an earlier check spent.
    st, data, _ = req(APP, "GET", "/api/v1/hdr", client_ip=ip(), xff="203.0.113.9", target=POD)
    hdrs = {k: v for k, v in ((data or {}).get("headers") or {}).items()
            if k in ("x-forwarded-for", "x-real-ip", "cf-connecting-ip")}
    say(None, "AC3 forwarding headers as the backend received them", json.dumps(hdrs))


def ac4_body():
    # 256 KiB, not NGINX's 1 MiB default, so a 413 at 512 KiB can only come from the policy.
    big = post_ver(ip(), POD, body=b"x" * (512 * 1024))
    small = post_ver(ip(), POD, body=b"x" * (128 * 1024))
    say(big == 413 and small == 200, "AC4 body limit 256 KiB (policy, not the 1 MiB default)",
        f"512 KiB -> {big}, 128 KiB -> {small}")
    other = req(APP, "POST", "/login", client_ip=ip(), body=b"x" * (512 * 1024), target=POD)[0]
    say(other == 200, "AC4 the body limit is scoped to its route (512 KiB to /login accepted)", f"status {other}")
    free = req(APP, "POST", "/app/home", client_ip=ip(), body=b"x" * (512 * 1024), target=POD)[0]
    say(free == 200, "AC4 a route with no policy accepts 512 KiB", f"status {free}")
    slash = req(VER, "POST", "/api/v1/verifications/x", client_ip=ip(), body=b"x" * (512 * 1024), target=POD)[0]
    say(slash == 413, "AC4 the prefix route carries the body limit too", f"status {slash}")


def stream(path, deadline, target=None):
    """Read an SSE stream; return (list of (event, client receive time), ended, seconds open). Times are the
    client's own monotonic clock, so no clock is compared across pods."""
    c = http.client.HTTPConnection(target or SVC, 80, timeout=deadline)
    t0 = time.monotonic()
    c.request("GET", path, headers={"Host": APP, "CF-Connecting-IP": ip()} if VARIANT == "a"
              else {"Host": APP})
    try:
        r = c.getresponse()
    except (TimeoutError, OSError, http.client.HTTPException) as e:
        print(f"INFO [{VARIANT}/{ROLE}] stream {path}: no response ({type(e).__name__}: {e}) after "
              f"{time.monotonic() - t0:.1f} s", flush=True)
        return [], False, time.monotonic() - t0
    events, ended = [], False
    try:
        while True:
            line = r.fp.readline()
            if not line:
                break
            line = line.decode().strip()
            if line == "data: end":
                ended = True
                break
            if line.startswith("data: "):
                ev = json.loads(line[6:])
                events.append((ev["i"], time.monotonic()))
    except (TimeoutError, OSError):
        pass
    return events, ended, time.monotonic() - t0


def ac5_stream():
    for pod in PODS:
        ev, ended, _ = stream("/notifications/stream?n=5&gap=1", 30, target=pod)
        gaps = [round(b[1] - a[1], 3) for a, b in zip(ev, ev[1:])]
        say(len(ev) == 5 and ended and all(abs(g - 1) < 0.3 for g in gaps),
            f"AC5 copy {pod}: five events arrive 1 s apart (±300 ms, client clock; buffering would bunch them)",
            f"inter-arrival {gaps}")
    ev, ended, secs = stream("/notifications/stream?n=25&gap=1", 60)
    say(len(ev) == 25 and ended, "AC5 a stream with traffic stays open past 25 s", f"{len(ev)} events, {secs:.1f} s")
    for pod in PODS:
        ev, ended, secs = stream("/notifications/stream?n=1&gap=0&idle=20", 60, target=pod)
        say(not ended and 13 < secs < 19, f"AC5 copy {pod}: a stream idle beyond the 15 s read timeout is closed",
            f"ended={ended}, closed after {secs:.1f} s")
    # Control: the same stream on a route WITHOUT the ProxySettingsPolicy (buffering on, 60 s default timeout).
    # If its events also arrive evenly, the timing check cannot tell buffering apart and the evidence that
    # buffering is off is nginx -T alone (Phase 11 T05).
    ev, ended, _ = stream("/sse-control/stream?n=20&gap=0.1", 30, target=POD)
    gaps = [round(b[1] - a[1], 3) for a, b in zip(ev, ev[1:])]
    bunched = sum(1 for g in gaps if g < 0.02)
    # Measured 2026-12-26: with buffering on, NGF withheld the whole stream until the 60 s default read timeout and
    # then sent no event, so "no events" is the buffered outcome, and the check below can tell the two apart.
    say(len(ev) < 20 or bunched > 0, "AC5 control: with buffering ON the same stream does NOT arrive event by event",
        f"{len(ev)} events in 30 s, {bunched} gaps under 20 ms")
    ev, ended, _ = stream("/notifications/stream?n=20&gap=0.1", 30, target=POD)
    gaps = [round(b[1] - a[1], 3) for a, b in zip(ev, ev[1:])]
    say(len(ev) == 20 and all(abs(g - 0.1) < 0.05 for g in gaps), "AC5 20 events 100 ms apart arrive 100 ms apart (policy route)",
        f"gaps {gaps}")


if ROLE == "main":
    ac1_routes()
    ac2_buckets()
    ac3_spoofing()
    ac4_body()
    ac5_stream()
else:
    ac3_spoofing()
print(f"RESULT [{VARIANT}/{ROLE}] {'FAIL ' + ', '.join(failed) if failed else 'ALL PASS'}", flush=True)
sys.exit(1 if failed else 0)
