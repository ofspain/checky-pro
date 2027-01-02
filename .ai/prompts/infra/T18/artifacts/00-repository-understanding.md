# infra · T18 · Phase 0 — Repository Understanding

## 1. Architecture summary (what T18 sits beside)

- **L4:** one tool per layer. Cloudflare is owned by `infra/platform/cloudflare/`, with `plan` (a diff) and
  `apply`. Its API token lives in SSM, and nothing is created in a console.
- **L9, R15:** public traffic enters only through a remote-managed Cloudflare Tunnel. cloudflared (T19) runs
  `tunnel run --token-file` with the token ESO copies from SSM `<ssm_parameter_path>cloudflare/tunnel-token`
  (`gitops/infrastructure/edge-cloudflared/secrets.yaml:13`). The tunnel's ingress is T18's: both hosts to
  `http://edge-nginx.gateway.svc:80` (`edge-cloudflared/cloudflared.yaml:1-2`).
- **The zones:**
  - `checkychain.com` was added to Cloudflare on 2027-01-02 (Free plan) and is **Pending**. The account
    maintainer at the registrar (Squarespace) must change the nameservers.
  - It holds 3 TXT records imported from Squarespace: SPF `-all`, DMARC `p=reject; sp=reject`, and
    `_domainkey` `v=DKIM1; p=`.
  - `.com.ng` is an existing zone, from the demo.
  - `.org` and `.ng` are not added yet.
- **Both environments use one zone** (Q6): prod's `checkychain.com` and `verify.checkychain.com`, rehearsal's
  `rehearsal.checkychain.com` and `verify-rehearsal.checkychain.com` (`config/*.yaml` `owner:`).

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `cloudflare/README.md` (placeholder) | `cloudflare/cf.py`, its desired-state builder, a fake API for tests |
| `config/*.yaml` `edge.cloudflare.verifications_rule` (10/min, 60 s) | config keys for the zone, redirect zones, email |
| `config/schema.json` | schema entries for them |
| `tools/render.py` (`load`, `ssm_parameter_path`) | — |
| `tools/platform-passwords.py` (the SSM writing pattern: SecureString, platform key, boto3 imported lazily) | — |
| `.github/workflows/infra.yml` (static jobs) | the plan's offline check |

## 3. Established patterns

- Tools are Python 3 scripts in `tools/`, run with `-I`, import `render` for config (`render.load(env)`), and keep
  AWS imports lazy so tests run without AWS.
- Values come from config (R35, `check_literals`). Secrets go only to SSM SecureString under the platform key
  (L13, R21), and a rerun never overwrites.
- Generated output is checked by `render.py --check`.

## 4. Testing conventions

- `unittest` under `tools/tests/`, run by pytest in CI.
- Expected values come from the spec or config text, never from the module under test.
- The lean rule (owner, 2026-12-30): the build, one real behavioural test, lint, the suites.

## 5. Known gaps / unknowns

- **The API token:** L4 says SSM. Its scope and who creates it are the owner's (the open T18 token decision).
- **SES's DKIM tokens** exist only after task 8's SES identity (FU-T08-1). I do not know their values until then.
- **Whether `.org` and `.ng` are in the same registrar account:** I do not know.
- **Email Routing's destination inbox** is personal. It cannot go in git (package §9).
