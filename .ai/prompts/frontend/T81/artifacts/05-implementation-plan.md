<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T81 · Phase 5 — Implementation Plan

| Step | What | Expected red |
|---|---|---|
| 1 | `auth/roles.ts` (D1), `features/admin/AdminScreen.tsx` (D3), `features/admin/AdminRoute.tsx` (D2) | none (unreferenced) |
| 2 | `routes.tsx`: `ADMIN_PATH`, element `<AdminRoute />`; layout link via `useCanSeeAdminArea()` (D4); catalogue `shell.admin`, `admin.heading`, `admin.explanation` | census suites; read each failure, then edit |
| 3 | `features/admin/adminAreaHiddenFromOtherRoles.test.tsx` (AC1-AC6) | — |
| 4 | Commit, then harness (45th copy, machinery byte-identical) | — |

Every census number is taken from a failing line, never typed from a prediction (T70's frozen rule).
