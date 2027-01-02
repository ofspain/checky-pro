# infra · T18 · Phase 10 — Test Manifest

Lean (D12). No production code changed in this phase.

| Test | Verifies |
|---|---|
| `CloudflareTest.test_apply_converges_and_keeps_what_it_does_not_own` | **AC1 (L4):** a first `plan` makes no write; `apply` converges; a second `plan` is empty; drift is found and corrected; a foreign record is kept; the two environments do not fight |
| the same | **AC2 (R15, L9, R21):** the remote-managed tunnel; both hosts proxied to `<id>.cfargotunnel.com`; ingress to the gateway, then a 404; the token in SSM encrypted, once, and again if deleted (IR01) |
| the same | **AC3 (R24):** `ssl` strict, `always_use_https` on, TLS 1.2, HSTS one year with subdomains |
| the same | **AC4 (R25, OQ-T18-5 (a)):** one rate rule on `/api/v1/verifications`, 10 s and 10 s |
| the same | **AC5:** the WAF rule on `/actuator` and `/internal` |
| the same | **AC6 (Q6):** `.org` and `.ng` 301 to `https://checkychain.com` with the path and query; null MX, SPF `-all`, DMARC reject; `.com.ng` untouched (C1) |
| the same | **AC7 (Q6, Q7):** Squarespace's SPF (seeded quoted) and DKIM deleted; one DMARC, `p=none` with reports; Email Routing's SPF the only one; `ops@` forwarded to the SSM inbox, never printed |
| `OfflineTest.test_both_environments_validate` and the CI step | **AC8 (package §8):** the plan dry-run for prod and rehearsal |
| `OfflineTest.test_a_rule_the_free_plan_cannot_hold_is_refused` | **AC8:** R25 as written (60 s) is refused on Free |
| `cf.py --ses-dkim abc` (measured) | IR07: refused before any call |

**Probe:** with `delete:` dropped, `CloudflareTest` fails (phase 6).

**[L], the first live `plan` and `apply`:**
- the API's real shapes and the token's permissions;
- the apex CNAME beside MX and TXT;
- null MX `.`;
- a rule's read-back fields (S4);
- Email Routing's records;
- the tunnel connecting (T19's connectors).
