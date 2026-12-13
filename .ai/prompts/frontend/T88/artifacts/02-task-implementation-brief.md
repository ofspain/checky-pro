<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T88 · Phase 2 — Task Implementation Brief

## Task

**T88 — getEffectiveRoles** (`tasks.md:160`, R27).

## Purpose

ADMIN sees an account's effective roles beside the rest of the account, the list T89-T92 will change.

## Scope

**In:** a Roles row on the ADMIN lookup result. **Out:** changing roles (T89-T92); COMPLIANCE (no role operation);
backend (`[]` for an unknown account is the server's).

## Business Rules

R27, D-033, L4, L6, L11.

## Files to Create

`features/admin/adminOperation_getEffectiveRoles_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `catalogue.ts`; census from failures.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

Phase 1 §2. AC2: on a 404 lookup, exactly one request (the lookup), no `/roles`.

## Constraints

Literal `GET '/admin/accounts/{accountUuid}/roles'` in its own statement, reading its 200. The roles state belongs
to the shown account and is replaced, not merged, on each lookup.

## Open Questions

OQ-T88-1 (automatic fetch: the one Kimi should challenge), OQ-T88-2 (order), OQ-T88-3, OQ-T88-4. No blockers.
