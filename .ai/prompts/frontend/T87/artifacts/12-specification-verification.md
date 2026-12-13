<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T87 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §4.2, §6 rows 18, 19 "predicted survivors", 17 "equivalent" | 07 §1 | **Correct.** Unlike its T85-T86 reviews, it no longer calls the untested branches equivalent |
| §5.4 the `it.each` over two bodies "kills the mutant that would make the line depend on the body" | harness rows | **No such row exists.** Row 9 parses the body without changing the line; it is killed by the spies. The two-body case is the right claim, but no row measures its "same line" half (it would need a body-reading line, which COMPLIANCE cannot have without also failing the spies) |
| §3 AC1 **3**, AC3 **3** | instances | **6** and **4**; rows sum to 18 of its own 22 (as its Phase 8) |
| §1 18 / 21 | harness as committed | **Consistent**; no run output committed |
| §5.1-5.3, 5.5 | suite | **Correct** |

## 1 · The task, clause by clause

> **87. adminUnlockAccount.** Verifies `adminOperation_adminUnlockAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:159`

| Clause (R27) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminUnlockAccount` | lookup action on a shown `LOCKED`; any returned status shown; rows 2-7 | **MET** |
| COMPLIANCE is offered it | the form's third action; rows 8-16, 20-22 | **MET** |
| COMPLIANCE sees no account detail | body unread (spies); copy true whatever the state; no `GET` | **MET** |
| Its own named test | 22 cases | **MET** |

**R27's account operations are complete**: lookup (T82), delete (T83), activate (T84), suspend (T85), reinstate (T86),
unlock (T87).

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | both action tables | live: LOCKED → ACTIVE; 200 unchanged in every other state; MERCHANT 403; 404 | AC1-AC6 ×22 |
| R20 | "clear a brute-force lockout" | `LockoutService.resetLockout` zeroes unconditionally | AC2, AC3 |
| D-033 / OQ-T84-4 | COMPLIANCE reads no body | census `non-reader` ×3; T56 `POST ×3` | AC3 |
| L4 | gate `=== 'locked'`; five copy rows; catalogue display `lockout` | T28 | inherited |

## 3 · Carried

OQ-T85-4 (401), OQ-T87-3 (409 kept, unreachable), OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2946 / 2946**, 71 files.

## 5 · Verdict

**PASS.**
