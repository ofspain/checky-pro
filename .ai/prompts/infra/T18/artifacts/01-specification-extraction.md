# infra · T18 · Phase 1 — Specification Extraction

## Business Rules
- **R15:** public traffic enters only through the tunnel. T18 makes the tunnel and points the public hosts at it.
- **R21:** no secret in git. The API token and the tunnel token live only in SSM.
- **R24:**
  - Always Use HTTPS, minimum TLS 1.2 and HSTS on the public hosts, through the tunnel to the gateway's
    plain-HTTP ClusterIP;
  - SSL mode Full (strict).
- **R25:** one rate-limiting rule, `POST /api/v1/verifications`, 10 a minute per IP, blocking 60 s.
- **R35:** values from config.
- **Q6 (design §4b):**
  - `.org`, `.ng` and `.com.ng` 301 to `checkychain.com` (path and query kept) by a Redirect Rule, with no origin;
  - each of them gets a null MX, SPF `v=spf1 -all` and DMARC `p=reject`;
  - `notify.checkychain.com`: SES DKIM and a MAIL FROM `bounce.notify.checkychain.com`;
  - DMARC on `checkychain.com` starts at `p=none` with reports.
- **Q7:** `ops@checkychain.com` through Cloudflare Email Routing (forward only).

## Locked Decisions
- **L4:** the tool, `plan` and `apply`, the token in SSM, nothing in a console.
- **L5:** no inbound path.
- **L9:** Tunnel → NGF → services; TLS at Cloudflare.
- **package.md §1:** the Free plan allows one rate-limiting rule per zone.

## Files involved
- **New:**
  - `infra/platform/cloudflare/cf.py`, the desired-state module and its tests;
  - config keys and their schema.
- **Read:** `tools/render.py`, `config/*.yaml`, `edge-cloudflared/*`, `tools/platform-passwords.py`.

## Dependencies
- Cloudflare API v4: zones, DNS records, zone settings, rulesets (`http_ratelimit`, `http_request_firewall_custom`,
  `http_request_dynamic_redirect`), `cfd_tunnel` and its configurations, Email Routing.
- SSM: the API token (read), the tunnel token (write once), the forward-to address (read).
- SES's DKIM tokens from task 8's stack (FU-T08-1).

## Acceptance Criteria
- **AC1 (L4):** `plan` prints every difference and changes nothing. `apply` makes the account match and is
  idempotent: a second `plan` is empty.
- **AC2 (R15, L9):** one remote-managed tunnel per environment, ingress for both hosts to the gateway service with
  a final 404. The tunnel token goes to SSM `<path>cloudflare/tunnel-token` once. Proxied CNAMEs go to
  `<id>.cfargotunnel.com`.
- **AC3 (R24):** SSL `strict`, `always_use_https` on, `min_tls_version` 1.2, HSTS on.
- **AC4 (R25):** the rate rule from `edge.cloudflare.verifications_rule`.
- **AC5:** WAF custom rules (package §2). The spec names none; see Open Questions.
- **AC6 (Q6):** the three redirect zones, with their records.
- **AC7 (Q6, Q7):** `checkychain.com`'s email records (DMARC `p=none` with reports, Email Routing's MX and SPF)
  and `notify`'s DKIM and MAIL FROM.
- **AC8 (package §8):** an offline plan check in CI, "a Cloudflare config dry-run (plan)" that fails when a rule
  or record does not parse.

## Tests required
- package §8, Edge: the plan dry-run.
- Boundary: an empty second plan; a changed setting is detected; records outside the tool's names are left alone.

## Open Questions
- **OQ-T18-1, the token:** L4 fixes SSM. The scope and who creates it are open. Default (a): the owner creates
  one API token with exactly the permissions the tool uses, on the four zones, and stores it with the AWS CLI
  at `/themistra/<env>/cloudflare/api-token`.
- **OQ-T18-2, the WAF custom rules:** the spec names no rule. Default (a): block `/actuator` and `/internal` at
  the edge. That is defence in depth over R27, where the gateway already 404s them.
- **OQ-T18-3, one zone, two environments:** zone-wide settings exist once. Default (a): `prod` owns the
  zone-wide parts (settings, the rate rule, the WAF rules, email, the redirect zones). `rehearsal` owns only its
  tunnel and its two host records.
- **OQ-T18-4, the Email Routing inbox:** personal, so it cannot go in git. Default (a): SSM
  `/themistra/prod/cloudflare/ops-forward-to`, written by the owner.
