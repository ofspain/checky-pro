<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T87 · Phase 2 — Task Implementation Brief

## Task

**T87 — adminUnlockAccount** (`tasks.md:159`, R27).

## Purpose

ADMIN and COMPLIANCE can clear a brute-force lockout: ADMIN on the account it looked up, COMPLIANCE by ID.

## Scope

**In:** Unlock in both action tables. **Out:** backend (no 409 for unlock is the server's choice); R27's
remaining operations are not account operations.

## Business Rules

R27, R20, D-033, OQ-T84-4, L4, L6, L11.

## Files to Create

`features/admin/adminOperation_adminUnlockAccount_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `ComplianceAccountActions.tsx`, `catalogue.ts`; census from failures; the T85/T86
COMPLIANCE-matrix cases (OQ-T87-4).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

Phase 1 §2. ADMIN AC2 also: a 200 that returns a status other than `ACTIVE` (the lock was already cleared
elsewhere) shows that status and the line still holds. COMPLIANCE AC3: a 200 whose body says `LOCKED`→`ACTIVE` and a
200 on an unlocked account produce **the same line**.

## Constraints

As T86: one literal call per action per module, COMPLIANCE never reads a body, one guard per surface.

## Open Questions

**OQ-T87-1** (success copy: the one Kimi should challenge), OQ-T87-2, OQ-T87-3, OQ-T87-4. No blockers.
