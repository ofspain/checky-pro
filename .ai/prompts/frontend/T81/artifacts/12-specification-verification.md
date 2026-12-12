<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T81 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest 2/2/4/2/3/2 = 15 | `it(` in the file | **Correct** |
| §4.3 canary: invisible to everyone, AC1 fails | TR-T81-1 `return false`, 11 failures | **Correct**: the first right canary description in seven tasks |
| **§4.1 row families** | Harness labels | **Wrong in four ways**: -3 is listed under two families; -23 (explanation missing) is filed under "banner link"; -8 (base64url translation) is called "no UTF-8 decode"; **-7, -11, -12** (string `roles`, four segments, module-scope cache) are in no family |
| §6 OQ-T78-2 closed by `aebcbf46` | 07 §3 | **Correct** |

## 1 · The task, clause by clause

> **81. Admin area hidden from other roles.** Users without ADMIN or COMPLIANCE do not see the admin area.
> Verifies `adminAreaHiddenFromOtherRoles`. Cites R27. — `tasks.md:153`

| Clause | Where it is met | Verdict |
|---|---|---|
| "Users without ADMIN or COMPLIANCE do not see the admin area" | AC2 (six role sets incl. case near-misses: no link, no word, no href; `/app/admin` → home, `REPLACE`, never mounted); AC3 (unreadable tokens); TR-T81-2, -4, -5, -14, -15, -17, -18, -19 | **MET** |
| … and those WITH them do (R27's positive half, needed for T82+) | AC1; TR-T81-1, -3, -20 to -23 | **MET** |
| … per the CURRENT token | AC4; TR-T81-12, -13 | **MET**, with D6's between-navigation limit recorded |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 "any other role SHALL NOT see the admin area" | `auth/roles.ts`, `AdminRoute`, layout link | measured tokens for all four roles; server 403s | AC1-AC4 ×10 |
| L3 / L16 (nothing copied or stored) | per-call read, no state | — | AC5 ×3 |
| R20 (no PII / verification state off a token) | second decoder held by T19/T30/T31's claim bounds | allowlist rows | inherited suites |
| L5 (bootstrap cannot tell USER from MERCHANT) | role module names neither | — | T70 suite's new case |

## 3 · Carried

| | |
|---|---|
| D6 | Stale between navigations after a sibling tab's renewal; operations 403 server-side |
| OQ-T78-2 | **Closed** by `aebcbf46`; watch for a further sighting |
| for T82 | L4's carve-out goes live when `adminGetAccount` fetches; T56's AC6 pin is written to fail then |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2801 / 2801**, 65 files.

## 5 · Verdict

**PASS.**
