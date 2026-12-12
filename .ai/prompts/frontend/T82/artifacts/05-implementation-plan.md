<!-- MODEL: Kimi 2.7 — Phase 5 (Implementation Plan). -->

# frontend · T82 · Phase 5 — Implementation Plan

| Step | What | Expected red |
|---|---|---|
| 1 | `auth/roles.ts`: add `hasRole` helper | none |
| 2 | `i18n/catalogue.ts`: add T82 admin keys | none |
| 3 | `features/admin/AccountLookup.tsx`: form, validation, request, result/outcome | none (unreferenced) |
| 4 | `features/admin/AdminScreen.tsx`: render `AccountLookup` for ADMIN only | none |
| 5 | `features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx`: AC1-AC6 | compilation/tests |
| 6 | `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`: add GET admin accounts row | test failure until row added |
| 7 | Update T56 AC6 pin and any census suites from their own failures | test failures |
| 8 | Run named suite, `tsc`, `oxlint`, whole suite, fix | — |
| 9 | Commit implementation artifacts and code | — |

Every census number is taken from a failing line, never typed from a prediction.
