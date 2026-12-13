<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T84 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest "22 tests" | per-AC rows 4/1/3/1/5/1/2/2 | **Wrong arithmetic**: the rows sum to **19**. AC1 is **7** instances (1 + four `it.each` + `DELETED` + COMPLIANCE), not 4. The total of 22 is right; the table is not |
| §4.1 row families | harness labels 2-25 | **Correct**: every killable row in exactly one family; 13 named in §6 |
| §5.3 rows that also fail T83's suite: 4, 5, 6, 7, 9, 12, 19, 22-25 | per-row suite attribution from the run files | **Correct**, but **row 21 is missing**: it fails T82's and T83's suites too (and T28's D-033 control) |
| §2 "five observations" | 10 §1 | Six rows. Trivial |

## 1 · The task, clause by clause

> **84. adminActivateAccount.** Verifies `adminOperation_adminActivateAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:156`

| Clause (R27) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminActivateAccount` | AC1, AC3, AC4; `POST …/activate` from a confirmation; TR-T84-1, -4, -6 | **MET** |
| COMPLIANCE is not | AC1 (no lookup surface, no request); measured 403; TR-T84-21 | **MET** |
| Its own named test | 22 cases | **MET** |

Offered only where the server accepts it (`PENDING_VERIFICATION`; 409 otherwise, measured): TR-T84-2, -20.

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `AccountLookup.tsx` action table | live: ADMIN 200 (`ACTIVE`, verified), COMPLIANCE/MERCHANT 403, 404, 409 ×4 states | AC1-AC8 ×22 |
| D-024 (backend) | confirmation names the unconfirmed email | catalogue | AC3 |
| L4 / D-033 | two state gates admitted by name | T28 gate rows | inherited |
| L11 | step focus, busy on both, outcomes announced and focused | rows 7, 11, 15, 19 | AC3-AC6 |
| L6 / body discipline | literal call per action, own statement reads its 200 | client census `POST` `reader` / `streams: true` | census |

## 3 · Carried

| | |
|---|---|
| **OQ-T84-4** | **Owner decision before T85**: COMPLIANCE's suspend/reinstate/unlock without the ADMIN-only lookup |
| OQ-T83-4 | Backend: deleted accounts' tokens keep working |
| OQ-T82-1 | Email shown |
| FU-T39-1 | Module-scope scan sees 3 of `AccountLookup.tsx`'s 4 tables |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2877 / 2877**, 68 files.

## 5 · Verdict

**PASS.**
