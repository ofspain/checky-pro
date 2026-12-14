<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T94 · Phase 2 — Task Implementation Brief

## Task

**T94 — listRoles** (`tasks.md:166`, R27).

## Purpose

ADMIN sees every role that exists, with its description, beside the form that creates them.

## Scope

**In:** the list in `RoleCatalogue.tsx`; loading/failed states; re-read after create. **Out:** templates (T95-T96);
editing or deleting roles (no endpoint); COMPLIANCE; backend (FU-T93-1).

## Files to Create

`features/admin/adminOperation_listRoles_matchesRoleMatrix.test.tsx`.

## Files to Modify

`RoleCatalogue.tsx`, `catalogue.ts`; censuses from failures (client census: a GET reader; T56: `RoleCatalogue` gains a
GET; key set; T93's suite where its request expectations no longer hold).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal `client.GET('/admin/roles')`, read as JSON (it is a reader); validated before use.
- A generation ref so a stale read never lands; state, not module scope (FU-T39-1).
- `EntryList` / `FieldList` / `FieldListItem` only.

## Open Questions

OQ-T94-1 (sort), OQ-T94-2 (padded names: the one Kimi should challenge), OQ-T94-3, OQ-T94-4. No blockers.
