<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T90 · Phase 2 — Task Implementation Brief

## Task

**T90 — removeRole** (`tasks.md:162`, R27).

## Purpose

ADMIN removes a directly-assigned role from the shown account, confirms it, and sees the Roles row re-read, which is
where a template-held role is seen to stay.

## Scope

**In:** a Remove button on T89's field; the step; outcomes; the self-ADMIN refusal; the re-read.
**Out:** templates (T91-T92); per-name buttons; COMPLIANCE; backend (FU-T90-1, FU-T89-1).

## Business Rules

R27, T83 D3-D6, T89 D2-D7, L4, L6, L11.

## Files to Create

`features/admin/adminOperation_removeRole_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `catalogue.ts`; censuses from failures (client census: `DELETE`, non-reader, streamed; T56:
methods gain a second `DELETE` on the existing `…/roles/{roleName}` path).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

Phase 1 §2.

## Constraints

- `'removeRole'` joins `ActionName` and shares the guard, step and outcome.
- A literal streamed `DELETE '/admin/accounts/{accountUuid}/roles/{roleName}'`, body never read.
- The self check reads the signed-in subject from the token the screen already has; it never asks the server.

## Open Questions

OQ-T90-1 (shared field: the one Kimi should challenge), OQ-T90-2 (self-ADMIN refusal), OQ-T90-3, OQ-T90-4.
No blockers.
