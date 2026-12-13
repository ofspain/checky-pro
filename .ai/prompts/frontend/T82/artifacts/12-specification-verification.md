<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T82 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §1 32/32, 2834/2834, 21/22 + 1 equivalent | 09 §4, row 23 run | **Consistent**. No run output committed, so the "independent run" is unverified again |
| **§3 manifest** | per-`describe` count of the file | **Wrong.** AC2 has **9** cases (4 valid + 5 invalid), not 6. "AC9" does not exist: it is AC8's live-region case counted a second time under its harness row. Its rows sum to 30, not 32 |
| §2 "seven observations" | 10 §1 | Eight rows. Trivial |
| §4.1 row families | harness labels 2–23 | **Correct**, every row in exactly one family: the first right family table in eight tasks |
| §6 limits | 07 §1, 04 §5, D6 | **Correct** |

## 1 · The task, clause by clause

> **82. adminGetAccount.** Verifies `adminOperation_adminGetAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:154`

| Clause (R27, `requirements.md:89-97`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminGetAccount` | AC1; lookup sends `GET /admin/accounts/{accountUuid}` (AC2); TR-T82-1 | **MET** |
| COMPLIANCE is not (absent from its list) | AC1, measured live 403; TR-T82-2 | **MET** |
| Any other role does not see the admin area | T81, unchanged (`adminAreaHiddenFromOtherRoles` green) | **MET** |
| D-033: status view, ADMIN only, by `accountUuid` | AC2, AC3; scans admit it with their own bound (T28 D-033 control: one importer, ADMIN-gated) | **MET** |
| Its own named test | `adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx`, 32 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 / D-033 | `AccountLookup.tsx`, `AdminScreen.tsx`, `hasRole` | live: ADMIN 200, COMPLIANCE/MERCHANT 403, unknown 404, no token 401 | AC1-AC8 ×32 |
| L4 (account state not leaked elsewhere) | carve-out confined to one module | T28 `PERMITTED_STATE_DISPLAY`, T29 rows, T56 AC6 one-module pin | inherited suites |
| L11 (outcomes announced) | status region: busy, found, four outcome lines | TR-T82-13, -23 | AC7, AC8 |
| Contract read only on 200 | census `reader`, no body parse otherwise | client census row | T-client census |

## 3 · Carried

| | |
|---|---|
| **OQ-T82-1** | Email is displayed; D-033 names only the status. **Owner decision outstanding** |
| OQ-T82-2 | 404 for an unknown UUID is undocumented in `auth.yaml` |
| OQ-T82-3 | Server answers 500 to a malformed UUID (client validates first) |
| D6 | Stale between navigations |
| Process | Kimi authored Phases 4-6 (`5154a204`) "requested by the user", unconfirmed |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2834 / 2834**, 66 files.

## 5 · Verdict

**PASS**, with OQ-T82-1 left to the owner.
