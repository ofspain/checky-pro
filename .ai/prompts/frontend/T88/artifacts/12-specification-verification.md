<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T88 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §4.3, §6: row 19 (`submit()` no longer clears roles) was **KILLED/inherited** in its run, "detected by the invalid-entry path" | reran row 19 alone, twice (`12-row19-rerun-a.txt`, `-b.txt`) | **Wrong.** **SURVIVED** both times, as in pass 1: 3 of 3. The mechanism is also wrong: the invalid branch calls `setAccount(null)`, and the Roles row renders only beside an account, so a stale roles value cannot show there. No run output was committed for the claim |
| §1 "22 / 24 killed, 1 predicted survivor" | follows from the row 19 claim | **Wrong**: 21 killable killed, 1 equivalent (7), 2 predicted survivors (18, 19) |
| §3 AC2 **4**, AC3 **5** | instances | **7** and **9** (repeated from its Phase 8) |
| §5.1-5.5 | suite | **Correct** |

## 1 · The task, clause by clause

> **88. getEffectiveRoles.** Verifies `adminOperation_getEffectiveRoles_matchesRoleMatrix`. Cites R27. — `tasks.md:160`

| Clause (R27 + contract `[ADMIN]`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `getEffectiveRoles` | the Roles row on the lookup, read after its 200; rows 1-17, 21-25 | **MET** |
| COMPLIANCE is not | no roles request from its form; row 20; T56 pin | **MET** |
| Its own named test | 24 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `loadRoles` after the lookup's 200 | live: `string[]`; COMPLIANCE/MERCHANT 403 | AC1-AC6 ×24 |
| Contract (no 404 for unknown) | read only once the lookup proves the account | live: unknown UUID → `200 []` | AC2 |
| Frozen D2 (own counter) | `rolesGeneration` bumped by `submit()` only | rows 2, 6 | AC4 |
| L4 | role names are the server's, not catalogue words; no state words added | T28/T29 unchanged | inherited |

## 3 · Carried

OQ-T85-4 (401, now also the roles read), OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2970 / 2970**, 72 files.

## 5 · Verdict

**PASS.**
