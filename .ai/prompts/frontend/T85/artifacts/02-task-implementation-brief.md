<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T85 · Phase 2 — Task Implementation Brief

## Task

**T85 — adminSuspendAccount** (`tasks.md:157`, R27).

## Purpose

ADMIN and COMPLIANCE can suspend an account: ADMIN on the account it looked up, COMPLIANCE by ID without seeing it.

## Scope

**In:** Suspend in T84's action table (ADMIN); a new COMPLIANCE ID-only action form with Suspend; shared machinery
(OQ-T85-2). **Out:** reinstate and unlock (T86, T87: they join the same two surfaces); backend.

## Business Rules

R27, D-033, the owner's OQ-T84-4 decision, L4, L6, L11.

## Locked Decisions

L4 (as scoped by D-033), L6, L11.

## Dependencies

`AccountLookup.tsx` (T84 table), `AdminScreen.tsx`, `auth/roles.ts` (`hasRole`, `currentRoles`), T82's UUID rule,
`createAuthApi(tabSessionBoundary(navigate))`, `FocusHolder`, `StatusRegion`, `ActionButton`, `TextField`, `Form`.

## Inputs

ADMIN: Suspend on the shown account. COMPLIANCE: an ID, then Suspend, then Confirm.

## Outputs

ADMIN: the new state. COMPLIANCE: one line naming the ID. Or an outcome line.

## State Changes

Server: → `SUSPENDED`. Screen: as above.

## Files to Create

- `features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx`.
- `features/admin/ComplianceAccountActions.tsx` (name is Kimi's call).

## Files to Modify

`AccountLookup.tsx`, `AdminScreen.tsx`, `catalogue.ts`; census from their own failures (client census, key set, T28,
**T56's pin** to exactly two modules, sign-out module scope).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; the T82-T84 named suites.

## Acceptance Criteria

As Phase 1 §2. Detail:

| AC | Detail |
|---|---|
| AC1 | `["COMPLIANCE"]`: ID field + Suspend; no lookup field, no `GET`. `["ADMIN"]`: no ID-only form; Suspend on a shown `ACTIVE`, `LOCKED`, `PENDING_VERIFICATION`; none on `SUSPENDED`, `DELETED`. `["ADMIN","COMPLIANCE"]`: the lookup (ADMIN wins), not both |
| AC3 | COMPLIANCE 200 with a body carrying an email and a status: **neither appears anywhere** in the DOM |
| AC4 | COMPLIANCE lines: suspended / no account with that ID / no access / could not be suspended in its current state / may not have been suspended |

## Constraints

Body read only where rendered: ADMIN's 200 (`reader`); COMPLIANCE never reads it (`non-reader`, streamed). UUID
through `params`.

## Open Questions

OQ-T85-1 (COMPLIANCE 409 copy), OQ-T85-2 (shared machinery), OQ-T85-3 (existence probe, recorded). **No blockers**.
