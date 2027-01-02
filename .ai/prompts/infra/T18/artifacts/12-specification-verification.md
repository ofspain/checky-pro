# infra · T18 · Phase 12 — Specification Verification

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Task 18: `cf.py plan\|apply` (L4) | Yes | `infra/platform/cloudflare/cf.py`, `desired.py` | `CloudflareTest` | [L] the live account | — |
| Tunnel (R15, L9) | Yes | `desired.build` (tunnel), `plan_tunnel` | AC2 | [L] connectors connect | — |
| DNS records | Yes | the host CNAMEs; `delete:`; the (name, type, tag) match (D03) | AC1, AC2, AC7 | — | — |
| SSL/TLS (R24) | Yes | `settings` | AC3 | — | — |
| R25 rate-limiting rule | **As far as the Free plan allows** | `verifications_rule` 10 s / 2 / 10 s | AC4, the offline refusal | R25's 10 a minute and 60 s block | **OQ-T18-5, owner.** The gateway holds R25's exact 10 a minute (R26) |
| WAF custom rules | Yes | `/actuator`, `/internal` (OQ-T18-2 (a)) | AC5 | — | — |
| Q6 redirect zones | Yes | `.org`, `.ng`; `.com.ng` after task 29 (C1) | AC6 | the zones `.org` and `.ng` to be added by the owner | `.com.ng` deferred for the demo (package §10) |
| Q6/Q7 email records | Yes | DMARC `p=none` + reports; Email Routing; SES with `--ses-dkim` | AC7 | SES's tokens (task 8, FU-T08-1) | — |
| R21, R35 | Yes | tokens in SSM only; every value from config | gitleaks; `check_literals` 0; render `--check` | — | — |
| package §8: the plan dry-run | Yes | the CI step | `OfflineTest` | — | — |

## The approving engineer's answers

1. **Complete?** The tool is complete. It has not run against the live account: that needs the token (OQ-T18-1)
   and the Active zone.
2. **Every acceptance criterion?**
   - Yes against the fake, and offline in CI.
   - R25 is met only as closely as the Free plan allows (OQ-T18-5).
3. **Any LOCKED decision violated?**
   - No. L4: plan/apply, the token in SSM.
   - **One console action to bring back into code:** during the zone bootstrap, the owner deleted Squarespace's
     six parking records in the dashboard. The zone's addition is outside the tool (the registrar bootstrap). The
     deletions left nothing for the tool to own, and `plan` would report them as unmanaged had they stayed.
4. **Remaining risks:**
   - **The live API's shapes** (TR01). The first `plan` is read before any `apply`.
   - **FU-T18-1:** `www.checkychain.com` has no record.
   - **The apex is pointed at a tunnel** that has no connector until the cluster runs (S6).

**PASS**: the tool is built and tested against a fake of the documented API, and its offline check runs in CI. The live run, R25's Free-plan gap (OQ-T18-5) and `www` (FU-T18-1) are the owner's or [L], and recorded.

## Owner decisions, 2027-01-02 (spec v0.3.11)

- **OQ-T18-5, decided (a):** the owner accepts the Free-plan rule, and R25 is amended to it: 2 requests per 10 s
  per IP on the path, a 10 s block, with the gateway keeping the exact 10 a minute (R26). R25 is now met as
  written.
- **FU-T18-1, decided:** `www.checkychain.com` 301s to `checkychain.com`, path and query kept. It is
  `edge.cloudflare.redirect_hosts`, with a proxied placeholder A record and one `http_request_dynamic_redirect`
  rule in the main zone (1 of the Free plan's 10). `CloudflareTest` checks the rule and the record. Design §4b Q6
  records it.
