<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T86 · Phase 2 — Task Implementation Brief

## Task

**T86 — adminReinstateAccount** (`tasks.md:158`, R27).

## Purpose

ADMIN and COMPLIANCE can lift a suspension: ADMIN on the account it looked up, COMPLIANCE by ID.

## Scope

**In:** Reinstate in `AccountLookup`'s table; COMPLIANCE's form becomes an action table (Suspend, Reinstate).
**Out:** unlock (T87, which joins the same tables); backend.

## Business Rules

R27, D-033, OQ-T84-4, L4, L6, L11.

## Dependencies

T85's two modules, `accountUuid.ts`, `ActionButton`, `Form`, `StatusRegion`, `FocusHolder`.

## Files to Create

`features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `ComplianceAccountActions.tsx`, `catalogue.ts`; census from failures; T85's suite helpers if
OQ-T86-1 lands as proposed.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

Phase 1 §2. ADMIN AC2 must drive **both** 200 outcomes (`ACTIVE` from a verified, `PENDING_VERIFICATION` from an
unverified account). COMPLIANCE AC3: a 200 body saying `ACTIVE` with an email: neither appears, body unread.

## Constraints

One literal call per action per module; COMPLIANCE never reads a body; one in-flight guard per surface across all
its actions; the step names the action and the snapshotted ID.

## Open Questions

**OQ-T86-1** (COMPLIANCE form shape: the one Kimi should challenge), OQ-T86-2, OQ-T86-3. No blockers.
