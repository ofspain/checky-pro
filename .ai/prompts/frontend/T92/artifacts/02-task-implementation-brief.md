<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T92 · Phase 2 — Task Implementation Brief

## Task

**T92 — removeRoleTemplate** (`tasks.md:164`, R27).

## Purpose

ADMIN takes a template off the shown account, confirms it, and sees the Roles row re-read.

## Scope

**In:** Remove template on T91's field; step; outcomes; refusals; re-read. **Out:** template CRUD (T95, T96);
COMPLIANCE; backend (FU-T90-1).

## Files to Create

`features/admin/adminOperation_removeRoleTemplate_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `catalogue.ts`; censuses from failures (client census: a DELETE non-reader; T56: a third DELETE,
no new path; T28 count 6; key set).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- `'removeRoleTemplate'` joins `ActionName`, `RoleAction`, `isRoleAction()`, `OFFERED` (its own gate), `KEYS`,
  `MESSAGE_ID`; a literal streamed `DELETE`.
- `openRoleStep` reads the template field for both template actions.
- The field renders if either template action is offered; each button asks its own gate (T90's Phase 7 lesson).

## Open Questions

OQ-T92-1 (copy), OQ-T92-2, OQ-T92-3. No blockers.
