# infra · T18 · Phase 6 — Test plan

Lean (D12). `tools/tests/test_t18_cloudflare.py`.

## `CloudflareTest`: one behavioural test

An in-process HTTP fake of the API. It checks the Bearer token and paginates every list at 3 items.

- **The account starts as checkychain.com is today:**
  - a Pending zone;
  - Squarespace's SPF (quoted, as the API may return it), DMARC and empty DKIM;
  - one foreign TXT;
  - `.org` and `.ng` zones;
  - `.com.ng` with one A record.
- **Checked:**
  - `plan` first makes no write and reports the Pending status;
  - `apply` converges and a second `plan` is empty;
  - R24's four settings, with the values written from the spec;
  - the tunnel: remote-managed, the two hosts as proxied CNAMEs to `<id>.cfargotunnel.com`, ingress to the
    gateway, a final 404;
  - the tunnel token in SSM, encrypted, written once;
  - Squarespace's SPF and DKIM removed; DMARC `p=none` with reports; the foreign record kept; Email Routing's SPF
    the only one;
  - `ops@` (from config) forwarded to the SSM inbox, which no output line shows;
  - R25's rule and the WAF rule;
  - `.org` and `.ng`: a 301 to `https://checkychain.com` with the path and the query, null MX, SPF `-all`,
    DMARC reject;
  - `.com.ng` untouched;
  - drift (`ssl` set back to `full`) is found and corrected;
  - rehearsal then writes only its tunnel and its two host records, and neither environment's plan then shows a
    change (no fight).

## `OfflineTest`

- Both environments' dry-runs pass.
- R25 as written (a 60 s period) is refused on the Free plan.

## Probe

With config's `delete:` list dropped, `CloudflareTest` fails. Measured, then restored.

## Also

- tools suite;
- render `--check`, `check_literals`;
- actionlint, gitleaks.

## [L], the first live run

- the real API's shapes and permissions;
- the apex CNAME beside MX and TXT;
- null MX `.` accepted;
- whether the read-back of a rule adds fields, which would make `plan` never empty.
