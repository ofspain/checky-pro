"""The Cloudflare state an environment declares, built from config alone (spec/infra T18 D01).

Pure: no network, no AWS. `cf.py` compares this with the account and, in `apply`, makes the account match.

One zone holds both environments' hosts (Q6). Only the environment with `edge.cloudflare.zone_owner` declares the
zone-wide parts: the SSL/TLS settings (R24), the rate-limiting rule (R25), the WAF rule, the zone's mail records,
Email Routing and the redirect zones (Q6). Every environment declares its own tunnel and the two host records that
point at it (T18 D02).
"""
from __future__ import annotations

import json

TUNNEL_TARGET = "{tunnel_id}.cfargotunnel.com"  # cf.py fills in the tunnel's id
PLACEHOLDER_A = "192.0.2.1"  # RFC 5737 documentation address: proxied, never reached (T18 D08)

# Cloudflare's plan limits, from its availability tables (read 2027-01-02):
#   https://developers.cloudflare.com/waf/rate-limiting-rules/  (rate rules: count, periods, timeouts, fields)
#   https://developers.cloudflare.com/waf/custom-rules/          (custom rules: count)
#   https://developers.cloudflare.com/rules/url-forwarding/      (single redirects: count)
PLAN_LIMITS = {
    "free": {"rate_rules": 1, "custom_rules": 5, "redirects": 10, "periods": {10}, "timeouts": {10},
             "rate_fields": {"http.request.uri.path"}},
    "pro": {"rate_rules": 2, "custom_rules": 20, "redirects": 25, "periods": {10, 15, 20, 30, 40, 45, 60},
            "timeouts": None, "rate_fields": {"http.host", "http.request.uri", "http.request.uri.path",
                                              "http.request.full_uri", "http.request.uri.query"}},
}

PHASE_RATE = "http_ratelimit"
PHASE_CUSTOM = "http_request_firewall_custom"
PHASE_REDIRECT = "http_request_dynamic_redirect"


def q(s: str) -> str:
    """A string literal in Cloudflare's rules language."""
    return json.dumps(s)


def txt_tag(content: str) -> str:
    """The key part of a TXT record: its `v=` tag (v=spf1, v=DMARC1, v=DKIM1), else the whole content."""
    first = content.strip().strip('"').split(";")[0].split()[0] if content.strip() else ""
    return first if first.lower().startswith("v=") else content


def key(rec: dict) -> tuple:
    """How records are matched (T18 D03): (name, type), and for TXT also the v= tag."""
    if rec["type"] == "TXT":
        return rec["name"], "TXT", txt_tag(rec["content"]).lower()
    return rec["name"], rec["type"]


def mail_lockdown(zone: str) -> list[dict]:
    """Q6: a zone that never sends mail: null MX (RFC 7505), SPF -all, DMARC reject."""
    return [{"type": "MX", "name": zone, "content": ".", "priority": 0},
            {"type": "TXT", "name": zone, "content": "v=spf1 -all"},
            {"type": "TXT", "name": f"_dmarc.{zone}", "content": "v=DMARC1; p=reject;"}]


def ses_records(email_domain: str, region: str, dkim_tokens: list[str]) -> list[dict]:
    """Q6: SES's Easy DKIM CNAMEs and the custom MAIL FROM `bounce.<email domain>` (task 8 gives the tokens)."""
    mail_from = f"bounce.{email_domain}"
    return ([{"type": "CNAME", "name": f"{t}._domainkey.{email_domain}", "content": f"{t}.dkim.amazonses.com",
              "proxied": False} for t in dkim_tokens]
            + [{"type": "MX", "name": mail_from, "content": f"feedback-smtp.{region}.amazonses.com", "priority": 10},
               {"type": "TXT", "name": mail_from, "content": "v=spf1 include:amazonses.com ~all"}])


def redirect_rule(expression: str, app_host: str, what: str) -> dict:
    """Q6: a 301 to the app host, the path and the query kept."""
    return {"description": f"Q6: {what} to {app_host}", "expression": expression, "action": "redirect",
            "action_parameters": {"from_value": {
                "target_url": {"expression": f"concat({q('https://' + app_host)}, http.request.uri.path)"},
                "status_code": 301, "preserve_query_string": True}}}


def build(cfg: dict, dkim_tokens: list[str] | None = None) -> dict:
    cf = cfg["edge"]["cloudflare"]
    owner = cfg["owner"]
    env = cfg["environment"]["name"]
    zone = cf["zone"]
    hosts = [owner["app_hostname"], owner["verification_hostname"]]
    for h in hosts:
        if not (h == zone or h.endswith("." + zone)):
            raise ValueError(f"{h} is not in the zone {zone}")

    tunnel = {"name": f"{cfg['tags']['project']}-{env}",
              "ingress": [{"hostname": h, "service": cf["tunnel_origin"]} for h in hosts]
              + [{"service": "http_status:404"}]}
    records = [{"type": "CNAME", "name": h, "content": TUNNEL_TARGET, "proxied": True} for h in hosts]
    main = {"records": records, "settings": {}, "rulesets": {}, "email_routing": None, "delete": []}
    state = {"env": env, "plan": cf["plan"], "zones": {zone: main}, "tunnel": tunnel}
    if not cf["zone_owner"]:
        return state

    main["settings"] = {  # R24
        "ssl": "strict",
        "always_use_https": "on",
        "min_tls_version": "1.2",
        "security_header": {"strict_transport_security": {
            "enabled": True, "max_age": cf["hsts_max_age_seconds"], "include_subdomains": True,
            "nosniff": True, "preload": False}},
    }
    rule = cf["verifications_rule"]
    main["rulesets"][PHASE_RATE] = [{  # R25 (OQ-T18-5 frozen a)
        "description": "R25: the verifications endpoint, per IP",
        "expression": f"(http.request.uri.path eq {q(rule['path'])})",
        "action": "block",
        "ratelimit": {"characteristics": ["cf.colo.id", "ip.src"], "period": rule["period_seconds"],
                      "requests_per_period": rule["requests_per_period"],
                      "mitigation_timeout": rule["block_seconds"]},
    }]
    main["rulesets"][PHASE_CUSTOM] = [{  # T18 D07
        "description": "R27: never-routed paths, refused at the edge too",
        "expression": " or ".join(f"starts_with(http.request.uri.path, {q(p)})"
                                  for p in cf["waf_blocked_path_prefixes"]),
        "action": "block",
    }]
    main["records"] += [{"type": "TXT", "name": f"_dmarc.{zone}",  # Q6: p=none with reports, then p=reject
                         "content": f"v=DMARC1; p=none; rua=mailto:{owner['alert_email']}"}]
    if dkim_tokens:
        main["records"] += ses_records(owner["email_domain"], cfg["aws"]["region"], dkim_tokens)
    main["email_routing"] = {"address": owner["alert_email"]}  # Q7; the destination comes from SSM
    main["delete"] = [d for d in cf["delete"] if d["name"] == zone or d["name"].endswith("." + zone)]
    www = [h for h in cf["redirect_hosts"]]  # Q6, FU-T18-1: e.g. www.<zone> -> the app host, path and query kept
    for h in www:
        if not h.endswith("." + zone) or h in hosts:
            raise ValueError(f"redirect host {h} must be in {zone} and not one of the served hosts")
    main["records"] += [{"type": "A", "name": h, "content": PLACEHOLDER_A, "proxied": True} for h in www]
    if www:
        main["rulesets"][PHASE_REDIRECT] = [redirect_rule(
            " or ".join(f"http.host eq {q(h)}" for h in www), owner["app_hostname"], ", ".join(www))]

    for rz in cf["redirect_zones"]:
        if not rz["redirect"]:
            continue  # T18 C1: left untouched
        name = rz["name"]
        state["zones"][name] = {
            "records": [{"type": "A", "name": name, "content": PLACEHOLDER_A, "proxied": True},
                        {"type": "A", "name": f"www.{name}", "content": PLACEHOLDER_A, "proxied": True}]
            + mail_lockdown(name),
            "settings": {"always_use_https": "on", "min_tls_version": "1.2"},
            "rulesets": {PHASE_REDIRECT: [redirect_rule("true", owner["app_hostname"], name)]},
            "email_routing": None,
            "delete": [],
        }
    return state


def validate(state: dict) -> list[str]:
    """What the plan cannot hold (package.md 8: the plan dry-run). An empty list means valid."""
    errors = []
    limits = PLAN_LIMITS.get(state["plan"])
    if limits is None:
        return [f"no limits recorded for plan {state['plan']}"]
    for zname, z in state["zones"].items():
        rs = z["rulesets"]
        counts = {PHASE_RATE: "rate_rules", PHASE_CUSTOM: "custom_rules", PHASE_REDIRECT: "redirects"}
        for phase, lim in counts.items():
            if len(rs.get(phase, [])) > limits[lim]:
                errors.append(f"{zname}: {len(rs[phase])} {phase} rules, the {state['plan']} plan allows {limits[lim]}")
        for phase, rules in rs.items():
            for r in rules:
                e = r["expression"]
                if e.count("(") != e.count(")") or e.count('"') % 2:
                    errors.append(f"{zname}: unbalanced expression in {phase}: {e}")
                if " matches " in e:
                    errors.append(f"{zname}: `matches` (regex) needs a Business plan: {e}")
        for r in rs.get(PHASE_RATE, []):
            rl = r["ratelimit"]
            if rl["period"] not in limits["periods"]:
                errors.append(f"{zname}: rate period {rl['period']} s, the {state['plan']} plan allows {sorted(limits['periods'])}")
            if limits["timeouts"] is not None and rl["mitigation_timeout"] not in limits["timeouts"]:
                errors.append(f"{zname}: block {rl['mitigation_timeout']} s, the {state['plan']} plan allows {sorted(limits['timeouts'])}")
            fields = {w for w in r["expression"].replace("(", " ").replace(")", " ").split() if w.startswith("http.")}
            if fields - limits["rate_fields"]:
                errors.append(f"{zname}: rate rule uses {sorted(fields - limits['rate_fields'])}, not on the {state['plan']} plan")
        seen = {}
        for rec in z["records"]:
            k = key(rec)
            if k in seen:
                errors.append(f"{zname}: two records for {k}")
            seen[k] = rec
    ing = state["tunnel"]["ingress"]
    if not ing or "hostname" in ing[-1]:
        errors.append("the tunnel's ingress must end with a catch-all rule")
    return errors
