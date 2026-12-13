<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T83 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest 3/1/3/3/5/1/3/2 = 21 | per-`describe` count, `it.each` instances expanded | **Correct**: the first right manifest in three tasks |
| §4.1 row families | harness labels 2-27 | **Correct in coverage**: every killable row is in a family; 16 and 22 are named in §6. Row 24 is listed twice (outcome rendering and announcement). Harmless |
| §2 "six observations" | 10 §1 | Seven rows. Trivial |
| §6 19/21 per-case | 09 §1 correction | **Correct** |

## 1 · The task, clause by clause

> **83. adminDeleteAccount.** Verifies `adminOperation_adminDeleteAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:155`

| Clause (R27, `requirements.md:89-97`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminDeleteAccount` | AC1, AC3, AC4; `DELETE /admin/accounts/{uuid}` sent only from a confirmation; TR-T83-1, -4 | **MET** |
| COMPLIANCE is not | AC1 (whole lookup surface absent, no request); measured live 403; TR-T83-27 | **MET** |
| Other roles see no admin area | T81, unchanged | **MET** |
| Its own named test | `adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx`, 21 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `AccountLookup.tsx` delete | live: ADMIN 200, COMPLIANCE/MERCHANT 403, 404, 409 | AC1-AC8 ×21 |
| D-033 / L4 | the outcome lines are admin-only copy | T28 rows ×4 + one gate row; T56 pin (one path, `GET` + `DELETE`) | inherited suites |
| L11 | step focus, busy, every outcome announced and focused | rows 5, 6, 19, 20, 23-25 | AC3, AC4-AC6 |
| L6 / body discipline | streamed, 200 read by `clone().json()` | client census `reader` / `streams: true` | census |

## 3 · Carried

| | |
|---|---|
| **OQ-T83-4** | **Backend:** deleted accounts' unexpired tokens keep working, an ADMIN's included (measured) |
| OQ-T83-3 | Self-delete allowed server-side |
| OQ-T83-5 | 404/409 undocumented |
| OQ-T82-1 | Email shown (owner) |
| D6 | Stale between navigations |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2855 / 2855**, 67 files.

## 5 · Verdict

**PASS.**
