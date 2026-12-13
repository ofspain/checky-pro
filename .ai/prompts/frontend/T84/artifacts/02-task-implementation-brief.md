<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T84 · Phase 2 — Task Implementation Brief

## Task

**T84 — adminActivateAccount** (`tasks.md:156`, R27).

## Purpose

An ADMIN can activate a shown account that is still waiting for email verification.

## Scope

**In:** Activate on the shown `PENDING_VERIFICATION` account, ADMIN only; its confirmation (OQ-T84-1); the call;
outcomes; whatever generalisation of T83's machinery OQ-T84-2 settles. **Out:** suspend/reinstate/unlock (T85-T87);
COMPLIANCE's access to them (OQ-T84-4); backend.

## Business Rules

R27, D-033, D-024, L6, L11.

## Locked Decisions

L4 (as scoped by D-033), L6, L11.

## Dependencies

T82/T83's `AccountLookup` (account state, generation, `StatusRegion`, `FocusHolder`, T79 step);
`createAuthApi(tabSessionBoundary(navigate))`.

## Inputs

Activate (and Confirm) on the shown account.

## Outputs

The account's new state, or one outcome line.

## State Changes

Server: `PENDING_VERIFICATION` → `ACTIVE`, `emailVerified` → `true`. Screen: the shown account updates.

## Files to Create

`features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx` (or a module it delegates to under `features/admin/`); `catalogue.ts`; client census (`POST`);
**T56 pin** (two paths, three methods); T28 rows from their own failures. **T83's suite must pass unchanged.**

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; T83's named suite.

## Acceptance Criteria

As Phase 1 §2. Detail:

| AC | Detail |
|---|---|
| AC1 | Shown `PENDING_VERIFICATION`: Activate present (and Delete). Shown `ACTIVE`, `LOCKED`, `SUSPENDED`, `DELETED`, unknown: no Activate |
| AC2 | Target = the shown account's `accountUuid`, never the field |
| AC3 | 200: status word Active, verified word Verified; `activated` line naming the account, focused; Activate gone |
| AC4 | 409 → "no longer waiting for verification"; failure → "may not have been activated" |
| AC5 | While one action is in flight neither Activate nor Delete opens a step |

## Constraints

Body read only on 200 (`clone().json()`, `reader` / `streams: true`). UUID through `params`.

## Open Questions

OQ-T84-1 (confirm: proposed yes), OQ-T84-2 (generalise: proposed yes), OQ-T84-3 (409 copy), OQ-T84-4 (COMPLIANCE
ahead). **No blockers** for Phase 3.
