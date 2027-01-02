# infra · T18 · Phase 5 — Implementation

## Files

- **`infra/platform/cloudflare/desired.py`** (pure):
  - builds the state from config;
  - `key()` matches records as D03 says;
  - `validate()` checks the Free plan's limits, from Cloudflare's availability tables (cited in the file);
  - writes the SES records when DKIM tokens are given.
- **`infra/platform/cloudflare/cf.py`:**
  - `Api`: urllib, the token only in the header, every list paginated;
  - `plan_zone`: deletions, settings, records, rulesets, Email Routing;
  - `plan_tunnel`;
  - `run()`: plan prints, apply executes in order; exit codes 0, 1 and 2;
  - `main()`: SSM through boto3, imported lazily; `--offline`; `--ses-dkim`.
- **`config/{prod,rehearsal}.yaml`** `edge.cloudflare`:
  - zone, `zone_owner` (prod only), plan, the tunnel's origin, HSTS;
  - the WAF prefixes, the R25 rule (10 s / 2 / 10 s), the redirect zones (`.com.ng` false), `delete:`.
  - The old `requests_per_minute: 10`, `block_seconds: 60` could not be built on Free.
  - `config/schema.json` has the new keys; a rate period must be one of Cloudflare's supported values.
- **`.github/workflows/infra.yml`:** the plan dry-run for both environments, in the `config` job.
- **`cloudflare/README.md`:** ownership, the owner's one-time steps, the token's permissions, the Free-plan limits.
- The generated `platform-values.yaml` gains the new keys as Flux variables (render's usual flattening; nothing
  reads them).

## Departures from the frozen brief, made when the docs were read (before any code)

Cloudflare's docs were read for each API shape: the rulesets, the redirects, the tunnel, the settings, Email
Routing and DNS.

- **D04:** the tunnel's id is kept in a String parameter `cloudflare/tunnel-id` beside the token, not in a
  parameter description. Same purpose, and readable with `get_parameter`.
- **D06 and D07:**
  - an entry point is created with `POST /zones/{id}/rulesets` (kind `zone`, the phase) and replaced with
    `PUT /zones/{id}/rulesets/{id}`, the two forms the docs show;
  - the tool owns the whole entry point of each phase it declares.
- **D09:** Email Routing's `POST /zones/{id}/email/routing/dns` "adds and locks the necessary MX and SPF records"
  (the docs), so the tool declares neither and deletes Squarespace's `v=spf1 -all` first.
- **Found by the test:** the app host is the zone apex, which also holds the mail records. A CNAME there must sit
  beside MX and TXT records. Cloudflare flattens an apex CNAME. So the clash check refuses only A and AAAA records
  beside an apex CNAME, and any other type elsewhere. This is my reading of Cloudflare's behaviour, not a quoted
  doc: [L], the first live `apply` creates it.
