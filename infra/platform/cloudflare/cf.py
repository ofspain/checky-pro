#!/usr/bin/env python3
"""Cloudflare as code (spec/infra L4, T18).

    AWS_PROFILE=<profile> python3 -I infra/platform/cloudflare/cf.py plan  <env>
    AWS_PROFILE=<profile> python3 -I infra/platform/cloudflare/cf.py apply <env>
                          python3 -I infra/platform/cloudflare/cf.py plan  <env> --offline   (CI: no network)

`plan` reads the account, prints each difference from what config declares (desired.py), and changes nothing; it
exits 2 when there is a difference, 0 when there is none. `apply` makes the same changes, in order: deletions first
(config's `delete:` list), then zone settings, records, rules, Email Routing and the tunnel.

- The API token is read from SSM `<ssm path>cloudflare/api-token` (L4, R21); it is sent only as a header.
- The tunnel token is written to SSM `<ssm path>cloudflare/tunnel-token` (SecureString, the platform key), with the
  tunnel's id beside it at `cloudflare/tunnel-id`; it is rewritten only if the tunnel changed (T18 C5). ESO gives it
  to cloudflared (T19).
- Email Routing forwards `owner.alert_email` to the inbox at SSM `<ssm path>cloudflare/ops-forward-to`, which is
  never printed (package.md 9: no personal address in the diff).
- Records and rules this tool does not declare are listed as unmanaged and left alone (T18 D03); the entry-point
  ruleset of each phase it declares is the tool's.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # python -I does not add the script's directory
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "tools"))
import desired  # noqa: E402
import render  # noqa: E402

API = "https://api.cloudflare.com/client/v4"


class CfError(Exception):
    pass


class Api:
    def __init__(self, token: str, base: str = API):
        self.base, self._token = base.rstrip("/"), token

    def call(self, method: str, path: str, body=None, query: dict | None = None):
        url = self.base + path + ("?" + urllib.parse.urlencode(query) if query else "")
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Authorization": f"Bearer {self._token}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                out = json.load(r)
        except urllib.error.HTTPError as e:
            try:
                errs = json.load(e).get("errors")
            except ValueError:
                errs = None
            raise CfError(f"{method} {path}: HTTP {e.code} {errs}") from None
        if not out.get("success", False):
            raise CfError(f"{method} {path}: {out.get('errors')}")
        return out

    def get(self, path, **query):
        return self.call("GET", path, query=query or None)["result"]

    def list(self, path, **query):
        """Every page (T18 C7)."""
        items, page = [], 1
        while True:
            out = self.call("GET", path, query={**query, "page": page, "per_page": 100})
            items += out["result"]
            info = out.get("result_info") or {}
            if page >= int(info.get("total_pages") or 1):
                return items
            page += 1


def norm_content(rec: dict) -> str:
    c = rec.get("content", "")
    if rec["type"] == "TXT" and len(c) >= 2 and c[0] == c[-1] == '"':
        c = c[1:-1]
    return c.rstrip(".").lower() if rec["type"] in ("CNAME", "MX") and c != "." else c


def same_record(want: dict, have: dict) -> bool:
    if norm_content(want) != norm_content(have):
        return False
    if "proxied" in want and bool(have.get("proxied")) != want["proxied"]:
        return False
    return "priority" not in want or have.get("priority") == want["priority"]


def rule_view(rule: dict) -> dict:
    """The fields the tool declares, so read-only fields Cloudflare adds (id, version, ref) do not count."""
    return {k: rule.get(k) for k in ("description", "expression", "action", "action_parameters", "ratelimit")
            if k in rule or k in ("description", "expression", "action")}


class Plan:
    def __init__(self):
        self.steps, self.notes = [], []

    def add(self, text: str, fn):
        self.steps.append((text, fn))

    def note(self, text: str):
        self.notes.append(text)


def plan_zone(api: Api, zname: str, z: dict, plan: Plan, ctx: dict) -> None:
    found = api.get("/zones", name=zname)
    if not found:
        plan.note(f"{zname}: not in the account. Add the zone first (the registrar bootstrap); nothing planned for it")
        ctx["missing"] = True
        return
    zone = found[0]
    zid = zone["id"]
    ctx.setdefault("account", zone["account"]["id"])
    if zone.get("status") != "active":
        plan.note(f"{zname}: status {zone.get('status')} (its nameservers are not yet Cloudflare's)")
    have = api.list(f"/zones/{zid}/dns_records")

    for d in z["delete"]:
        for h in have:
            if h["name"] == d["name"] and h["type"] == d["type"] and norm_content(h) == norm_content(d):
                plan.add(f"{zname}: delete {d['type']} {d['name']} {d['content']!r}",
                         lambda zid=zid, rid=h["id"]: api.call("DELETE", f"/zones/{zid}/dns_records/{rid}"))
    deleted = {(d["name"], d["type"], norm_content(d)) for d in z["delete"]}
    live = [h for h in have if (h["name"], h["type"], norm_content(h)) not in deleted]

    for sid, value in z["settings"].items():
        cur = api.get(f"/zones/{zid}/settings/{sid}")["value"]
        if cur != value:
            plan.add(f"{zname}: setting {sid}: {json.dumps(cur)} -> {json.dumps(value)}",
                     lambda zid=zid, sid=sid, value=value: api.call("PATCH", f"/zones/{zid}/settings/{sid}",
                                                                   {"value": value}))

    by_key = {}
    for h in live:
        by_key.setdefault(desired.key(h), []).append(h)
    declared = set()
    for want in z["records"]:
        want = dict(want)
        if want["content"] == desired.TUNNEL_TARGET:
            want["content"] = f"{ctx.get('tunnel_id') or '<new tunnel>'}.cfargotunnel.com"
            want["_tunnel"] = True
        k = desired.key(want)
        declared.add(k)
        if want["type"] == "CNAME":
            # At the apex Cloudflare flattens the CNAME, so the zone's MX and TXT may sit beside it; elsewhere,
            # and for address records at the apex, a CNAME must stand alone (T18 S: checked live, [L]).
            apex = want["name"] == zname
            clash = [h for h in live if h["name"] == want["name"] and h["type"] != "CNAME"
                     and (not apex or h["type"] in ("A", "AAAA"))]
            if clash:
                raise CfError(f"{zname}: {want['name']} has {', '.join(h['type'] for h in clash)} records; a CNAME "
                              "cannot sit beside them. Delete them (config `delete:`) first")
        cur = by_key.get(k, [])
        body = lambda w=want: {kk: (f"{ctx['tunnel_id']}.cfargotunnel.com" if kk == "content" and w.get("_tunnel")
                                    else vv) for kk, vv in w.items() if not kk.startswith("_")} | {"ttl": 1}
        if not cur:
            plan.add(f"{zname}: create {want['type']} {want['name']} {want['content']!r}",
                     lambda zid=zid, body=body: api.call("POST", f"/zones/{zid}/dns_records", body()))
        elif not same_record(want, cur[0]) or len(cur) > 1:
            plan.add(f"{zname}: update {want['type']} {want['name']} {norm_content(cur[0])!r} -> {want['content']!r}",
                     lambda zid=zid, rid=cur[0]["id"], body=body: api.call("PUT", f"/zones/{zid}/dns_records/{rid}",
                                                                          body()))
            for extra in cur[1:]:
                plan.add(f"{zname}: delete duplicate {extra['type']} {extra['name']} {norm_content(extra)!r}",
                         lambda zid=zid, rid=extra["id"]: api.call("DELETE", f"/zones/{zid}/dns_records/{rid}"))
    ctx.setdefault("unmanaged", []).extend(
        f"{zname}: {h['type']} {h['name']}" for h in live if desired.key(h) not in declared)

    if z["rulesets"]:
        existing = {r["phase"]: r for r in api.list(f"/zones/{zid}/rulesets") if r.get("kind") == "zone"}
        for phase, rules in z["rulesets"].items():
            if phase in existing:
                rid = existing[phase]["id"]
                cur = [rule_view(r) for r in api.get(f"/zones/{zid}/rulesets/{rid}").get("rules") or []]
                if cur != [rule_view(r) for r in rules]:
                    plan.add(f"{zname}: replace the {phase} rules ({len(cur)} -> {len(rules)})",
                             lambda zid=zid, rid=rid, rules=rules: api.call(
                                 "PUT", f"/zones/{zid}/rulesets/{rid}", {"rules": rules}))
            else:
                plan.add(f"{zname}: create the {phase} entry point with {len(rules)} rule(s)",
                         lambda zid=zid, phase=phase, rules=rules: api.call("POST", f"/zones/{zid}/rulesets", {
                             "name": f"themistra {phase}", "kind": "zone", "phase": phase, "rules": rules}))

    if z["email_routing"]:
        plan_email(api, zname, zid, z["email_routing"]["address"], plan, ctx)


def plan_email(api: Api, zname: str, zid: str, address: str, plan: Plan, ctx: dict) -> None:
    dest = ctx["forward_to"]()
    acc = ctx["account"]
    if not api.get(f"/zones/{zid}/email/routing").get("enabled"):
        plan.add(f"{zname}: enable Email Routing (Cloudflare adds and locks its MX and SPF records)",
                 lambda: api.call("POST", f"/zones/{zid}/email/routing/dns", {}))
    addresses = [a for a in api.list(f"/accounts/{acc}/email/routing/addresses") if a["email"] == dest]
    if not addresses:
        plan.add(f"{zname}: add the forwarding destination (from SSM); Cloudflare emails it a link to verify",
                 lambda: api.call("POST", f"/accounts/{acc}/email/routing/addresses", {"email": dest}))
    elif not addresses[0].get("verified"):
        plan.note(f"{zname}: the forwarding destination is not verified yet: its inbox has Cloudflare's link")
    matcher = [{"type": "literal", "field": "to", "value": address}]
    action = [{"type": "forward", "value": [dest]}]
    rules = api.list(f"/zones/{zid}/email/routing/rules")
    if not any(r.get("matchers") == matcher and r.get("actions") == action for r in rules):
        plan.add(f"{zname}: route {address} to the destination",
                 lambda: api.call("POST", f"/zones/{zid}/email/routing/rules", {
                     "name": f"Q7: {address}", "enabled": True, "priority": 0,
                     "matchers": matcher, "actions": action}))


def plan_tunnel(api: Api, t: dict, plan: Plan, ctx: dict) -> None:
    acc = ctx["account"]
    found = api.get(f"/accounts/{acc}/cfd_tunnel", name=t["name"], is_deleted="false")
    want = [{k: r[k] for k in ("hostname", "service") if k in r} for r in t["ingress"]]

    def configure():
        api.call("PUT", f"/accounts/{acc}/cfd_tunnel/{ctx['tunnel_id']}/configurations",
                 {"config": {"ingress": t["ingress"]}})

    def store_token():
        token = api.get(f"/accounts/{acc}/cfd_tunnel/{ctx['tunnel_id']}/token")
        ctx["ssm_put"]("cloudflare/tunnel-token", token, secure=True)
        ctx["ssm_put"]("cloudflare/tunnel-id", ctx["tunnel_id"], secure=False)

    if not found:
        def create():
            ctx["tunnel_id"] = api.call("POST", f"/accounts/{acc}/cfd_tunnel",
                                        {"name": t["name"], "config_src": "cloudflare"})["result"]["id"]
        plan.add(f"tunnel: create {t['name']} (remote-managed)", create)
        plan.add(f"tunnel: ingress {', '.join(r.get('hostname', r['service']) for r in t['ingress'])}", configure)
        plan.add("tunnel: write its token to SSM", store_token)
        return
    ctx["tunnel_id"] = found[0]["id"]
    cur = api.get(f"/accounts/{acc}/cfd_tunnel/{ctx['tunnel_id']}/configurations").get("config") or {}
    if [{k: r[k] for k in ("hostname", "service") if k in r} for r in cur.get("ingress") or []] != want:
        plan.add(f"tunnel: set {t['name']}'s ingress", configure)
    if ctx["ssm_get"]("cloudflare/tunnel-id") != ctx["tunnel_id"] or not ctx["ssm_has"]("cloudflare/tunnel-token"):
        plan.add("tunnel: write its token to SSM (absent, or for another tunnel)", store_token)  # T18 IR01


def build_plan(api: Api, state: dict, ctx: dict) -> Plan:
    plan = Plan()
    main = next(iter(state["zones"]))
    # The tunnel first, so the host records know its id; it needs the account, which the main zone gives.
    found = api.get("/zones", name=main)
    if found:
        ctx["account"] = found[0]["account"]["id"]
        plan_tunnel(api, state["tunnel"], plan, ctx)
    for zname, z in state["zones"].items():
        plan_zone(api, zname, z, plan, ctx)
    return plan


def ssm_io(cfg: dict):
    """(get, put) on the environment's SSM path, boto3 imported here so the tests need no AWS."""
    import boto3
    ssm = boto3.client("ssm", region_name=cfg["aws"]["region"])
    path = f"/{cfg['tags']['project']}/{cfg['environment']['name']}/"
    key = f"alias/{cfg['tags']['project']}-{cfg['environment']['name']}-platform"

    def get(name, decrypt=True):
        try:
            return ssm.get_parameter(Name=path + name, WithDecryption=decrypt)["Parameter"]["Value"]
        except ssm.exceptions.ParameterNotFound:
            return None

    def put(name, value, secure):
        kw = {"Type": "SecureString", "KeyId": key} if secure else {"Type": "String"}
        ssm.put_parameter(Name=path + name, Value=value, Overwrite=True, Tier="Standard", **kw)
    return get, put


def run(cfg: dict, mode: str, api: Api | None, get, put, dkim: list[str] | None = None, out=print) -> int:
    state = desired.build(cfg, dkim)
    errors = desired.validate(state)
    for e in errors:
        out(f"cf: invalid: {e}")
    if errors:
        return 1
    if api is None:
        out(f"cf: {state['env']}: the desired state is valid ({len(state['zones'])} zone(s), "
            f"{sum(len(z['records']) for z in state['zones'].values())} records, the tunnel {state['tunnel']['name']})")
        return 0

    def forward_to():
        v = get("cloudflare/ops-forward-to")
        if not v:
            raise CfError("SSM cloudflare/ops-forward-to is not set: the inbox Email Routing forwards to (owner)")
        return v
    ctx = {"ssm_get": lambda n: get(n, decrypt=False), "ssm_has": lambda n: get(n, decrypt=False) is not None,
           "ssm_put": put, "forward_to": forward_to}
    plan = build_plan(api, state, ctx)
    for n in plan.notes:
        out(f"cf: note: {n}")
    for u in ctx.get("unmanaged", []):
        out(f"cf: unmanaged (left alone): {u}")
    for text, _ in plan.steps:
        out(f"cf: {'apply' if mode == 'apply' else 'plan'}: {text}")
    if not plan.steps:
        out(f"cf: {state['env']}: no changes")
        return 2 if ctx.get("missing") else 0
    if mode != "apply":
        return 2
    for _, fn in plan.steps:
        fn()
    out(f"cf: {state['env']}: applied {len(plan.steps)} change(s)")
    return 2 if ctx.get("missing") else 0  # a zone not in the account is still to do


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["plan", "apply"])
    ap.add_argument("env")
    ap.add_argument("--offline", action="store_true", help="validate the desired state only, no network (CI)")
    ap.add_argument("--ses-dkim", default="", help="task 8's three SES DKIM tokens, comma-separated")
    args = ap.parse_args(argv)
    cfg = render.load(args.env)
    dkim = [t for t in args.ses_dkim.split(",") if t] or None
    if dkim and (len(dkim) != 3 or not all(re.fullmatch(r"[a-z0-9]{32}", t) for t in dkim)):
        ap.error("--ses-dkim takes SES's three Easy DKIM tokens, each 32 lowercase letters and digits (T18 IR07)")
    if args.offline:
        if args.mode == "apply":
            ap.error("--offline is for plan only")
        return run(cfg, "plan", None, None, None, dkim)
    get, put = ssm_io(cfg)
    token = get("cloudflare/api-token")
    if not token:
        print("cf: SSM cloudflare/api-token is not set (OQ-T18-1: the owner creates the token)", file=sys.stderr)
        return 1
    try:
        return run(cfg, args.mode, Api(token), get, put, dkim)
    except CfError as e:
        print(f"cf: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
