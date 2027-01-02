"""T18 D12: cf.py against an in-process fake of the Cloudflare API (the live run is [L]).

The account starts as checkychain.com really is (2027-01-02): a Pending zone holding Squarespace's three TXT records,
plus one foreign record. The expected values below are written from the spec's text (R24, R25, Q6, Q7) and the
config file, never from desired.py.
"""
from __future__ import annotations

import http.server
import itertools
import json
import os
import sys
import threading
import unittest
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
PLATFORM = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(PLATFORM, "cloudflare"))
sys.path.insert(0, os.path.join(PLATFORM, "tools"))
import cf  # noqa: E402
import render  # noqa: E402

TOKEN = "t18-fake-api-token"
ACCOUNT = "acc-t18"
PAGE = 3  # small, so every list crosses pages (T18 C7)


class Fake:
    def __init__(self):
        self.ids = (f"id{i}" for i in itertools.count(1))
        self.zones = {}
        self.records = {}      # zone id -> [record]
        self.settings = {}     # zone id -> {setting: value}
        self.rulesets = {}     # zone id -> [ruleset]
        self.email = {}        # zone id -> {"enabled": bool, "rules": []}
        self.addresses = []
        self.tunnels = []
        self.configs = {}
        self.writes = []

    def zone(self, name, status="active"):
        zid = next(self.ids)
        self.zones[zid] = {"id": zid, "name": name, "status": status, "account": {"id": ACCOUNT}}
        self.records[zid], self.rulesets[zid] = [], []
        self.settings[zid] = {"ssl": "full", "always_use_https": "off", "min_tls_version": "1.0",
                              "security_header": {"strict_transport_security": {
                                  "enabled": False, "max_age": 0, "include_subdomains": False, "nosniff": False,
                                  "preload": False}}}
        self.email[zid] = {"enabled": False, "rules": []}
        return zid

    def record(self, zid, **r):
        self.records[zid].append({"id": next(self.ids), "proxied": False, "ttl": 1, **r})

    def named(self, name):
        return next(z for z, v in self.zones.items() if v["name"] == name)

    # -- the routes --------------------------------------------------------------------------------------------
    def handle(self, method, path, query, body):
        p = path.removeprefix("/client/v4").strip("/").split("/")
        if method != "GET":
            self.writes.append((method, "/".join(p)))
        if p == ["zones"]:
            return [z for z in self.zones.values() if z["name"] == query.get("name")]
        if p[0] == "zones":
            zid, rest = p[1], p[2:]
            if rest == ["dns_records"]:
                if method == "POST":
                    rec = {"id": next(self.ids), "proxied": False, **body}
                    self.records[zid].append(rec)
                    return rec
                return self.records[zid]
            if rest[0] == "dns_records":
                i = next(n for n, r in enumerate(self.records[zid]) if r["id"] == rest[1])
                if method == "DELETE":
                    return {"id": self.records[zid].pop(i)["id"]}
                self.records[zid][i] = {"id": rest[1], "proxied": False, **body}
                return self.records[zid][i]
            if rest[0] == "settings":
                if method == "PATCH":
                    self.settings[zid][rest[1]] = body["value"]
                return {"id": rest[1], "value": self.settings[zid][rest[1]]}
            if rest == ["rulesets"]:
                if method == "POST":
                    rs = {"id": next(self.ids), "kind": body["kind"], "phase": body["phase"],
                          "rules": [{"id": next(self.ids), "version": "1", **r} for r in body["rules"]]}
                    self.rulesets[zid].append(rs)
                    return rs
                return [{k: v for k, v in rs.items() if k != "rules"} for rs in self.rulesets[zid]]
            if rest[0] == "rulesets":
                rs = next(r for r in self.rulesets[zid] if r["id"] == rest[1])
                if method == "PUT":
                    rs["rules"] = [{"id": next(self.ids), "version": "2", **r} for r in body["rules"]]
                return rs
            if rest == ["email", "routing"]:
                return {"enabled": self.email[zid]["enabled"]}
            if rest == ["email", "routing", "dns"]:
                self.email[zid]["enabled"] = True  # Cloudflare adds and locks these (its docs)
                for mx, prio in (("route1.mx.cloudflare.net", 13), ("route2.mx.cloudflare.net", 86)):
                    self.record(zid, type="MX", name=self.zones[zid]["name"], content=mx, priority=prio)
                self.record(zid, type="TXT", name=self.zones[zid]["name"],
                            content="v=spf1 include:_spf.mx.cloudflare.net ~all")
                return {}
            if rest == ["email", "routing", "rules"]:
                if method == "POST":
                    self.email[zid]["rules"].append(body)
                return self.email[zid]["rules"]
        if p[:2] == ["accounts", ACCOUNT]:
            rest = p[2:]
            if rest == ["email", "routing", "addresses"]:
                if method == "POST":
                    self.addresses.append({"email": body["email"], "verified": None})
                return self.addresses
            if rest == ["cfd_tunnel"]:
                if method == "POST":
                    t = {"id": next(self.ids), "name": body["name"], "config_src": body["config_src"]}
                    self.tunnels.append(t)
                    return t
                return [t for t in self.tunnels if t["name"] == query.get("name")]
            if rest[0] == "cfd_tunnel" and rest[2] == "configurations":
                if method == "PUT":
                    self.configs[rest[1]] = body["config"]
                return {"config": self.configs.get(rest[1])}
            if rest[0] == "cfd_tunnel" and rest[2] == "token":
                return f"tunnel-token-for-{rest[1]}"
        raise KeyError(f"{method} {path}")


def serve(fake: Fake):
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def go(self):
            u = urllib.parse.urlsplit(self.path)
            query = dict(urllib.parse.parse_qsl(u.query))
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n)) if n else None
            if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                code, out = 403, {"success": False, "errors": [{"message": "bad token"}]}
            else:
                try:
                    result = fake.handle(self.command, u.path, query, body)
                    code, out = 200, {"success": True, "errors": [], "result": result}
                    if isinstance(result, list) and self.command == "GET":  # paginate every list
                        page = int(query.get("page", 1))
                        out["result"] = result[(page - 1) * PAGE:page * PAGE]
                        out["result_info"] = {"page": page, "total_pages": max(1, -(-len(result) // PAGE))}
                except (KeyError, StopIteration, IndexError) as e:
                    code, out = 404, {"success": False, "errors": [{"message": str(e)}]}
            data = json.dumps(out).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = go

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class Ssm:
    def __init__(self, forward_to):
        self.values = {"cloudflare/ops-forward-to": forward_to}
        self.puts = []

    def get(self, name, decrypt=True):
        return self.values.get(name)

    def put(self, name, value, secure):
        self.puts.append((name, secure))
        self.values[name] = value


class CloudflareTest(unittest.TestCase):
    """Apply to an account in its real starting state; plan again; drift; a second environment."""

    def test_apply_converges_and_keeps_what_it_does_not_own(self):
        fake = Fake()
        com = fake.zone("checkychain.com", status="pending")
        fake.record(com, type="TXT", name="checkychain.com", content='"v=spf1 -all"')  # Squarespace, quoted as the API may
        fake.record(com, type="TXT", name="_dmarc.checkychain.com",
                    content="v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s")
        fake.record(com, type="TXT", name="_domainkey.checkychain.com", content="v=DKIM1; p=")
        fake.record(com, type="TXT", name="checkychain.com", content="t18-foreign-verification=abc")
        org, ng = fake.zone("checkychain.org"), fake.zone("checkychain.ng")
        comng = fake.zone("checkychain.com.ng")
        fake.record(comng, type="A", name="checkychain.com.ng", content="203.0.113.7", proxied=True)
        srv = serve(fake)
        self.addCleanup(srv.shutdown)
        base = f"http://127.0.0.1:{srv.server_address[1]}/client/v4"
        inbox = "t18-fake-inbox"  # no address in git but config's (tools/gitleaks.toml); the fake does not parse it
        ops = render.load("prod")["owner"]["alert_email"]  # Q7
        ssm = {"prod": Ssm(inbox), "rehearsal": Ssm(inbox)}
        lines = []

        def go(env, mode):
            lines.clear()
            return cf.run(render.load(env), mode, cf.Api(TOKEN, base), ssm[env].get, ssm[env].put, out=lines.append)

        # plan writes nothing
        self.assertEqual(go("prod", "plan"), 2)
        self.assertEqual(fake.writes, [])
        self.assertTrue(any("status pending" in l for l in lines), lines)

        self.assertEqual(go("prod", "apply"), 0, lines)
        self.assertEqual(go("prod", "plan"), 0, lines)
        self.assertIn("cf: prod: no changes", lines)

        # R24
        s = fake.settings[com]
        self.assertEqual((s["ssl"], s["always_use_https"], s["min_tls_version"]), ("strict", "on", "1.2"))
        hsts = s["security_header"]["strict_transport_security"]
        self.assertEqual((hsts["enabled"], hsts["include_subdomains"], hsts["max_age"]), (True, True, 31536000))
        # R15, L9: both prod hosts are proxied CNAMEs to the tunnel; its ingress ends in a 404
        (tunnel,) = [t for t in fake.tunnels if t["name"] == "themistra-prod"]
        self.assertEqual(tunnel["config_src"], "cloudflare")
        recs = {(r["name"], r["type"]): r for r in fake.records[com]}
        for host in ("checkychain.com", "verify.checkychain.com"):
            self.assertEqual(recs[(host, "CNAME")]["content"], f"{tunnel['id']}.cfargotunnel.com")
            self.assertTrue(recs[(host, "CNAME")]["proxied"])
        ingress = fake.configs[tunnel["id"]]["ingress"]
        self.assertEqual([r.get("hostname") for r in ingress], ["checkychain.com", "verify.checkychain.com", None])
        self.assertEqual({r["service"] for r in ingress[:2]}, {"http://edge-nginx.gateway.svc:80"})
        self.assertEqual(ingress[-1]["service"], "http_status:404")
        # R21: the tunnel token went to SSM, encrypted, once
        self.assertEqual(ssm["prod"].values["cloudflare/tunnel-token"], f"tunnel-token-for-{tunnel['id']}")
        self.assertEqual(ssm["prod"].puts.count(("cloudflare/tunnel-token", True)), 1)
        # Q6 mail: Squarespace's SPF and empty DKIM are gone, DMARC is p=none with reports, the foreign record kept
        txt = [r["content"].strip('"') for r in fake.records[com] if r["type"] == "TXT"]
        self.assertNotIn("v=spf1 -all", txt)
        self.assertNotIn("v=DKIM1; p=", txt)
        self.assertIn(f"v=DMARC1; p=none; rua=mailto:{ops}", txt)
        self.assertEqual([t for t in txt if t.startswith("v=DMARC1")], [f"v=DMARC1; p=none; rua=mailto:{ops}"])
        self.assertIn("t18-foreign-verification=abc", txt)
        self.assertIn("v=spf1 include:_spf.mx.cloudflare.net ~all", txt)  # Email Routing's, the only SPF
        # Q7: ops@ forwards to the SSM inbox, which no output line shows
        self.assertEqual(fake.email[com]["rules"][0]["matchers"][0]["value"], ops)
        self.assertEqual(fake.email[com]["rules"][0]["actions"][0]["value"], [inbox])
        # R25 (OQ-T18-5 frozen a) and the WAF rule
        phases = {rs["phase"]: rs["rules"] for rs in fake.rulesets[com]}
        (rate,) = phases["http_ratelimit"]
        self.assertIn('"/api/v1/verifications"', rate["expression"])
        self.assertEqual((rate["ratelimit"]["period"], rate["ratelimit"]["mitigation_timeout"]), (10, 10))
        # Q6, FU-T18-1 (owner, 2027-01-02): www 301s to the apex, with the path and the query
        (www,) = phases["http_request_dynamic_redirect"]
        self.assertIn('http.host eq "www.checkychain.com"', www["expression"])
        wfv = www["action_parameters"]["from_value"]
        self.assertEqual((wfv["status_code"], wfv["preserve_query_string"]), (301, True))
        self.assertIn('"https://checkychain.com"', wfv["target_url"]["expression"])
        self.assertTrue(recs[("www.checkychain.com", "A")]["proxied"])
        (waf,) = phases["http_request_firewall_custom"]
        self.assertIn('"/actuator"', waf["expression"])
        self.assertIn('"/internal"', waf["expression"])
        # Q6: .org and .ng 301 to the app host with the path and query, and send no mail; .com.ng untouched (C1)
        for z in (org, ng):
            (red,) = [rs for rs in fake.rulesets[z] if rs["phase"] == "http_request_dynamic_redirect"][0]["rules"]
            fv = red["action_parameters"]["from_value"]
            self.assertEqual((fv["status_code"], fv["preserve_query_string"]), (301, True))
            self.assertIn('"https://checkychain.com"', fv["target_url"]["expression"])
            self.assertIn("http.request.uri.path", fv["target_url"]["expression"])
            zr = {(r["type"], r["content"].strip('"')) for r in fake.records[z]}
            name = fake.zones[z]["name"]
            self.assertIn(("MX", "."), zr)
            self.assertIn(("TXT", "v=spf1 -all"), zr)
            self.assertTrue(any(r["name"] == f"_dmarc.{name}" and "p=reject" in r["content"] for r in fake.records[z]))
        self.assertEqual(fake.rulesets[comng], [])
        self.assertEqual(len(fake.records[comng]), 1)
        self.assertFalse(any(inbox in l for l in lines))

        # IR01: a deleted token is written again, though the tunnel is the same
        del ssm["prod"].values["cloudflare/tunnel-token"]
        self.assertEqual(go("prod", "apply"), 0, lines)
        self.assertEqual(ssm["prod"].values["cloudflare/tunnel-token"], f"tunnel-token-for-{tunnel['id']}")

        # drift is found and corrected
        fake.settings[com]["ssl"] = "full"
        self.assertEqual(go("prod", "plan"), 2)
        self.assertTrue(any("setting ssl" in l for l in lines), lines)
        self.assertEqual(go("prod", "apply"), 0)
        self.assertEqual(fake.settings[com]["ssl"], "strict")

        # rehearsal adds only its tunnel and its two hosts, and the two environments do not fight (C2)
        before = len(fake.writes)
        self.assertEqual(go("rehearsal", "apply"), 0, lines)
        own = (f"zones/{com}/dns_records", f"accounts/{ACCOUNT}/cfd_tunnel")
        writes = fake.writes[before:]
        self.assertTrue(writes)
        self.assertEqual([w for w in writes if not w[1].startswith(own)], [])
        self.assertEqual([m for m, w in writes if w.startswith(own[0])], ["POST", "POST"])  # its two hosts only
        self.assertEqual(go("rehearsal", "plan"), 0, lines)
        self.assertEqual(go("prod", "plan"), 0, lines)
        names = {r["name"] for r in fake.records[com] if r["type"] == "CNAME"}
        self.assertEqual(names, {"checkychain.com", "verify.checkychain.com", "rehearsal.checkychain.com",
                                 "verify-rehearsal.checkychain.com"})


class OfflineTest(unittest.TestCase):
    """package.md 8: the plan dry-run passes for both environments and refuses what the Free plan cannot hold."""

    def test_both_environments_validate(self):
        for env in ("prod", "rehearsal"):
            self.assertEqual(cf.main(["plan", env, "--offline"]), 0, env)

    def test_a_rule_the_free_plan_cannot_hold_is_refused(self):
        cfg = render.load("prod")
        cfg["edge"]["cloudflare"]["verifications_rule"]["period_seconds"] = 60  # R25 as written
        out = []
        self.assertEqual(cf.run(cfg, "plan", None, None, None, out=out.append), 1)
        self.assertTrue(any("rate period 60 s" in l for l in out), out)


if __name__ == "__main__":
    unittest.main()
