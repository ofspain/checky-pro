<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T93 · Phase 2 — Task Implementation Brief

## Task

**T93 — createRole** (`tasks.md:165`, R27).

## Purpose

ADMIN creates a new role, with an optional description, after a confirmation that says roles cannot be deleted.

## Scope

**In:** a role-catalogue section with a create form, step, outcomes and local refusals. **Out:** listing (T94);
templates (T95, T96); COMPLIANCE; backend (FU-T93-1).

## Files to Create

`features/admin/RoleCatalogue.tsx`; `features/admin/adminOperation_createRole_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AdminScreen.tsx` (render it for ADMIN); `AccountLookup.tsx` (export `isSendableRoleName`); `catalogue.ts`; censuses
from failures (client census: a POST **reader** if the 201 body is read, otherwise a streamed non-reader; T56: path
`/admin/roles`; MFA scans if any copy trips them; credential-shape `<Form>` count; key set; T28 if it gates).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal `POST '/admin/roles'`. Branch on status only; the 201 body is not needed (the snapshot names the role),
  so streamed, as a non-reader.
- The design-system primitives only (`Form`, `TextField`, `ActionButton`, `StatusRegion`, `Text`, `Heading`).
- No module-scope mutable state (FU-T39-1).

## Open Questions

OQ-T93-1 (refuse the unusable names: the one Kimi should challenge), OQ-T93-2 (confirmation), OQ-T93-3, OQ-T93-4. No
blockers.
