# infra · T18 · Phase 7 — Self-review

| # | Finding | Evidence | Outcome |
|---|---|---|---|
| S1 | `apply` returned 0 when a zone was not in the account, though the state has not converged | `cf.py` `run()` | **Fixed:** 2, as `plan` does |
| S2 | The test checked that the new DMARC exists, not that Squarespace's `p=reject; sp=reject` is gone. `sp=reject` left in place would fail `notify`'s mail | the test | **Fixed:** exactly one DMARC record, `p=none` |
| S3 | `Api.writes` was counted and never read | `cf.py` | **Removed** |
| S4 | A rule Cloudflare reads back may carry fields the tool does not declare, such as a default inside `ratelimit`. `rule_view` compares the declared keys only at the top level, so a nested default would make `plan` never empty | `rule_view` | **[L].** The first live `plan` after `apply` shows it. The fix is to compare the declared subset of `ratelimit` |
| S5 | `www.checkychain.com` has no record, so a visitor typing `www.` gets NXDOMAIN. Q6 names `www` only for the redirect zones | Q6 | **FU-T18-1, owner:** a `www` → apex 301 in the main zone (one more redirect; Free allows 10) |
| S6 | `apply` for prod points `checkychain.com` at a tunnel with no connector until the cluster runs. Visitors then see Cloudflare's tunnel error instead of nothing | package §10, step 3 | **Accepted.** Nothing serves `checkychain.com` today, and the demo's `.com.ng` is untouched (C1). Task 29's cut-over is then only `.com.ng`'s redirect |
| S7 | An error body from Cloudflare could echo the forwarding address (for example, "address already exists") into `CfError`, which is printed | `Api.call` | **Accepted, noted.** Only on a failed call to the owner's own terminal; never in CI, which runs `--offline` |
| S8 | HSTS with `includeSubDomains` covers every name in the zone, including rehearsal's and the mail-only `notify`/`bounce` | R24 | **Intended.** Every web name is HTTPS at Cloudflare; mail names serve no web |
| S9 | Null MX is written as content `.` priority 0 (RFC 7505). Whether Cloudflare's API accepts `.` for an MX is not in the docs I read | `mail_lockdown` | **[L]** |
| S10 | The apex CNAME beside MX and TXT (phase 5) | phase 5 | **[L]** |

Checks after the fixes:
- tools suite 203 passed, 9 skipped;
- render `--check`, `check_literals` 0;
- actionlint, gitleaks clean.
