# infra · T18 · Phase 4 — Frozen Brief

Frozen on the recommended defaults (the owner's standing rule), with phase 3's changes applied. OQ-T18-5 is the
owner's; it is frozen at (a) with every value in config, so (b) is a config change.

| # | Decision |
|---|---|
| D01 | `cloudflare/desired.py`: pure, config → desired state. `cloudflare/cf.py`: `plan`, `apply`, `--offline`; urllib only; boto3 lazily for SSM. |
| D02 | Ownership: `edge.cloudflare.zone_owner` (prod `true`, rehearsal `false`). The zone owner declares the zone settings, the rate rule, the WAF rule, email and the redirect zones. Every environment declares its tunnel and its two CNAMEs (C2). |
| D03 | Records are keyed by (name, type), except TXT, which is keyed by name and its tag (`v=spf1`, `v=DMARC1`). A declared key replaces what is there; undeclared records are listed as unmanaged and left alone; config's `delete:` list is deleted (C3). |
| D04 | Tunnel `themistra-<env>`, `config_src: cloudflare`; ingress = two hosts → `http://edge-nginx.gateway.svc:80`, then `http_status:404`. The token goes to SSM `<path>cloudflare/tunnel-token` (SecureString, the platform key alias from config), written when absent or when the tunnel id differs (C5). |
| D05 | R24: `ssl` strict, `always_use_https` on, `min_tls_version` 1.2, `security_header` HSTS with `edge.cloudflare.hsts_max_age_seconds`, subdomains, nosniff. |
| D06 | R25 (OQ-T18-5 (a)): `http_ratelimit`, `http.request.uri.path eq "/api/v1/verifications"`, characteristics `[cf.colo.id, ip.src]` (Cloudflare's required pair), `period` 10, `requests_per_period` 2, `mitigation_timeout` 10, action `block`; all from config. |
| D07 | WAF (OQ-T18-2 (a)): one `http_request_firewall_custom` rule blocking paths starting with each `edge.cloudflare.waf_blocked_path_prefixes` (`/actuator`, `/internal`). |
| D08 | Redirect zones (C1): `edge.cloudflare.redirect_zones` {name, redirect}. For `redirect: true`: one `http_request_dynamic_redirect` 301 rule to `https://<app host>` with the path, query kept; proxied A `192.0.2.1` at the apex and `www`; null MX, SPF `-all`, DMARC `p=reject`. `.com.ng` is `false` until task 29. |
| D09 | `checkychain.com`'s mail: DMARC `p=none` with `rua=mailto:<alert_email>`. Email Routing: enabled, its MX and SPF records, a destination from SSM `<prod path>cloudflare/ops-forward-to`, and a rule `<alert_email>` → it. SES DKIM and MAIL FROM only with `--ses-dkim` (C9). |
| D10 | The token: SSM `<path>cloudflare/api-token` (OQ-T18-1 (a)); the owner creates it with the permissions the README lists. |
| D11 | `--offline` in CI for both environments: builds, validates each expression's shape and the Free-plan counts (C12), with no network. |
| D12 | Lean: the build, one behavioural test against an in-process fake API (apply, an empty second plan, drift, a foreign record kept, the token once), lint, the suites. |
