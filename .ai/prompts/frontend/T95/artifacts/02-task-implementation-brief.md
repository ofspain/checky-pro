<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T95 · Phase 2 — Task Implementation Brief

## Task

**T95 — createRoleTemplate** (`tasks.md:167`, R27).

## Purpose

ADMIN creates a named template from roles that exist, after a confirmation that says templates cannot be removed.

## Scope

**In:** `TemplateCatalogue.tsx` with the create form, checkboxes, step, outcomes and refusals. **Out:** listing
templates (T96); editing/removing (no endpoint); COMPLIANCE; backend (FU-T93-1 widened to templates).

## Files to Create

`features/admin/TemplateCatalogue.tsx`; `features/admin/adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx`.

## Files to Modify

`RoleCatalogue.tsx` (render it with the loaded roles, and a callback to re-read the list on a 404); `catalogue.ts`;
censuses from failures (client census: a POST non-reader; T56: a FOURTH admin module, or `RoleCatalogue`'s pin if the
call lives there; credential `<Form>` table; design-system render sites and union; key set; the older suites' text-input
counts, now with checkboxes).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal streamed `POST '/admin/role-templates'`, a non-reader; branch on status only.
- Design-system primitives only (`Checkbox` included); its own guard and refs; no module-scope state.

## Open Questions

OQ-T95-1 (checkboxes: the one Kimi should challenge), OQ-T95-2 (a child component), OQ-T95-3, OQ-T95-4. No blockers.
