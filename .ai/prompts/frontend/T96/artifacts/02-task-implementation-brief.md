<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T96 · Phase 2 — Task Implementation Brief

## Task

**T96 — listRoleTemplates** (`tasks.md:168`, R27).

## Purpose

ADMIN sees every template, with its roles, beside the form that creates them.

## Scope

**In:** the list in `TemplateCatalogue.tsx`, its read, validation, order and re-reads. **Out:** editing or removing a
template (no endpoint); COMPLIANCE; backend.

## Files to Create

`features/admin/adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx`.

## Files to Modify

`TemplateCatalogue.tsx`; `catalogue.ts`; client census (a GET reader); T56 (`TemplateCatalogue`'s methods become
`GET`, `POST`); key set; the older suites' routing (U3).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal `GET '/admin/role-templates'`, a reader; branch on status, and only the 200 is read.
- Sort in the SPA: neither the templates' order nor any template's role order is one the contract promises, and the
  role order measurably changes between requests.
- Its own generation ref; nothing at module scope.

## Open Questions

OQ-T96-1 (validation), OQ-T96-2 (place), OQ-T96-3 (empty roles), OQ-T96-4 (older suites). No blockers.
