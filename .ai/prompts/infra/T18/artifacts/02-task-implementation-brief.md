# infra · T18 · Phase 2 — Task Implementation Brief

## Task
Task 18: `cloudflare/cf.py plan|apply`. It manages the tunnel, DNS, SSL/TLS (R24), the rate-limiting rule (R25),
the WAF custom rules, the redirect zones and the email records (design §4b Q6).

## Purpose
Cloudflare becomes code (L4). T19's connectors get their tunnel and token, and the Q6 domains get their redirects
and their mail lockdown.

## Scope
- **In:**
  - a desired state built from config only;
  - `plan` (read the account, diff, print; exit 2 when there are changes);
  - `apply` (the same, then write);
  - `--offline` (build and validate the desired state, no network: the CI check);
  - a fake API for the test.
- **Out:**
  - adding zones. The zone is the registrar-facing bootstrap; a Pending zone is reported, not created;
  - SES itself (task 8);
  - cut-over of production traffic (task 29).

## Business Rules
- **R15, L9:**
  - one remote-managed tunnel per environment, `themistra-<env>`;
  - ingress: each of the environment's two hosts → `http://edge-nginx.gateway.svc:80`, then `http_status:404`;
  - proxied CNAMEs → `<tunnel id>.cfargotunnel.com`.
- **R21:**
  - the API token is read from SSM `<path>cloudflare/api-token`;
  - the tunnel token is written to `<path>cloudflare/tunnel-token` (SecureString, the platform key), only when
    it is absent;
  - no token is printed.
- **R24 (zone `checkychain.com`):**
  - `ssl` = `strict`, `always_use_https` = `on`, `min_tls_version` = `1.2`;
  - `security_header` HSTS: enabled, `max_age` from config, subdomains included, nosniff.
- **R25:**
  - one `http_ratelimit` rule, path equals `/api/v1/verifications`, characteristic IP, block;
  - the period, the count and the timeout come from config;
  - **on the Free plan, only a 10 s period and a 10 s timeout exist, and the expression may use the path only**
    (OQ-T18-5).
- **WAF:** `http_request_firewall_custom` blocks `/actuator*` and `/internal*` (OQ-T18-2).
- **Q6, redirect zones** (`checkychain.org`, `.ng`, `.com.ng`):
  - one `http_request_dynamic_redirect` rule, 301 to `https://checkychain.com` + the path, query kept;
  - proxied placeholder A records (apex and `www`), `192.0.2.1`, with no origin;
  - null MX `0 .`, SPF `v=spf1 -all`, DMARC `v=DMARC1; p=reject;`.
- **Q6/Q7, `checkychain.com`'s email:**
  - DMARC `v=DMARC1; p=none; rua=mailto:<alert_email>`;
  - Email Routing: MX and SPF; a rule `<alert_email>` → the SSM forward-to address;
  - `notify`: SES's three DKIM CNAMEs, and the MAIL FROM MX and SPF on `bounce.notify`, when task 8's outputs
    give them, else shown as pending.
- **R35:** every value from config.

## Locked Decisions
- **L4:** plan/apply, the token in SSM, no console.
- **L5**, **L9**, **L13** (the platform key).
- **The Free plan** (design §4d: USD 0).

## Dependencies
- `tools/render.py` (`load`, the SSM path);
- boto3 SSM, imported lazily;
- Python's `urllib` (no new package);
- the Cloudflare API v4.

## Inputs
- `config/<env>.yaml`:
  - `owner.*`;
  - `edge.cloudflare.*`;
  - new: `edge.cloudflare.zone`, `redirect_zones`, `hsts_max_age_seconds`, `waf_blocked_path_prefixes`,
    `verifications_rule.{period_seconds, requests_per_period, block_seconds}`.
- SSM: `api-token`, `ops-forward-to`.

## Outputs
- The account's state.
- SSM `tunnel-token`.
- `plan`'s diff on stdout.

## State Changes
Cloudflare objects, and one SSM parameter.

## Files to Create
- `cloudflare/cf.py`;
- `cloudflare/desired.py` (pure: config → state);
- `tools/tests/test_t18_cloudflare.py` (a fake API).

## Files to Modify
- `cloudflare/README.md`;
- `config/{prod,rehearsal}.yaml`, `config/schema.json`;
- `.github/workflows/infra.yml` (`cf.py --offline` for both environments).

## Files NOT to Modify
`gitops/`, `cdk/`, the services, `infra/deploy/secrets/`.

## Acceptance Criteria
- **AC1 (L4):**
  - `plan` makes no write;
  - after `apply`, `plan` is empty;
  - records and rules the tool did not declare are left alone and listed as unmanaged.
- **AC2 (R15, L9, R21):** the tunnel, its ingress, its CNAMEs, the token in SSM once.
- **AC3 (R24):** the four settings.
- **AC4 (R25):** the one rate rule.
- **AC5:** the WAF rule.
- **AC6 (Q6):** the redirect zones.
- **AC7 (Q6/Q7):** the email records and the Email Routing rule.
- **AC8 (package §8):** `--offline` for both environments passes in CI and fails on an invalid rule.

## Required Tests
- **One behavioural test against a fake Cloudflare API** (in-process HTTP server):
  - `apply` on an empty account creates the declared state;
  - a second `plan` is empty;
  - a drifted setting is found and corrected;
  - a foreign record survives;
  - the tunnel token is written once.
- lint; the suites.

## Constraints
- **Security:**
  - the token is never in argv, env dumps or the output;
  - the tunnel token goes only to SSM;
  - the forward-to address is never printed.
- **Ownership (OQ-T18-3):** only `prod` owns the zone-wide objects; `rehearsal` touches only its tunnel and its
  two CNAMEs.
- **Free-plan limits:** 1 rate rule, 5 custom rules, 10 redirects per zone. `--offline` checks them.

## Open Questions
- OQ-T18-1 to OQ-T18-4: see phase 1, each with default (a).
- **OQ-T18-5, R25 on the Free plan. Owner.** R25 (10 a minute, a 1-minute block, POST) cannot be built on Free,
  per Cloudflare's availability table (https://developers.cloudflare.com/waf/rate-limiting-rules/):
  - the period is 10 s only;
  - the timeout is 10 s only;
  - the fields are Path and Verified Bot only.

  Only POST uses the exact path `/api/v1/verifications` (`ChainVerificationController.java:43,52`; GET is
  `/{id}`), so path-only matching loses nothing.

  - **(a) Free:** 2 requests per 10 s per IP, blocking 10 s, as the coarse edge limit. The gateway keeps R26's
    exact 10 a minute (`edge.gateway_limits.verifications`). R25 is amended to say so.
  - **(b)** a paid plan on `checkychain.com`, for the 1-minute period and timeout. That adds cost (§4d).

  Built with (a)'s values in config, so (b) is a config change.
