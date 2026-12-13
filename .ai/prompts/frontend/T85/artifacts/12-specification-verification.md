<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T85 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest, AC1 **6** | instances 1 + 2 + 3 + 2 + 1 | **9**. Rows sum to 20 of its own 23, the same table as its Phase 8 |
| §6 row 27 "documented as **equivalent**" | 07 §1, 10 §2 | **Wrong.** Removing the 401 branch puts a may-not-have line on screen after a 401: observable, not equivalent. It is an **untested** branch, carried as OQ-T85-4 |
| §5.4 "`/SERVER/` catches any regression that leaks the problem title" | the form and the lookup | **Overstated, and §6 contradicts it.** Neither surface reads a non-200 body, so no single-line mutant reaches it; 10 records it as a belt |
| §5.2 probes before every negative | the suite | **Correct** |
| §1 31 / 32, 0 disagreements | the harness as committed | **Consistent**; no run output committed |

## 1 · The task, clause by clause

> **85. adminSuspendAccount.** Verifies `adminOperation_adminSuspendAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:157`

| Clause (R27) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminSuspendAccount` | lookup action, offered unless `SUSPENDED`/`DELETED`; rows 4-9, 29, 30 | **MET** |
| COMPLIANCE is offered it | ID-only form (owner, OQ-T84-4); rows 1, 10-26, 32, 33 | **MET** |
| COMPLIANCE sees no account detail (owner, D-033) | body never read (spies; row 11); no `GET` (T56 per-module pin; row 3) | **MET** |
| Its own named test | 23 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `AccountLookup.tsx`, `ComplianceAccountActions.tsx`, `AdminScreen.tsx` | live: ADMIN and COMPLIANCE 200, MERCHANT 403, 404, 409 on `SUSPENDED`/`DELETED`, COMPLIANCE `GET` 403 | AC1-AC6 ×23 |
| D-033 / OQ-T84-4 | form reads no body, makes no `GET` | census `non-reader`; T56 `POST` only | AC3 |
| L4 | gate rows visible to T28; copy rows argued | T28 tables | inherited |
| L11 | step focus, `aria-busy` (SubmitButton now carries it), announced and focused lines | rows 18-22, 25 | AC3-AC5 |

## 3 · Carried

OQ-T85-3 (ID existence probe, server's), **OQ-T85-4** (401 untested on both admin surfaces), OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2900 / 2900**, 69 files.

## 5 · Verdict

**PASS.**
