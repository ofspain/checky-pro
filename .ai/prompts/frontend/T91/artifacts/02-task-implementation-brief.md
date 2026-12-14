<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T91 · Phase 2 — Task Implementation Brief

## Task

**T91 — assignRoleTemplate** (`tasks.md:163`, R27).

## Purpose

ADMIN grants the shown account every role in a named template, confirms it, and sees the Roles row re-read.

## Scope

**In:** a template-name field and Assign template; step; outcomes; refusals; re-read. **Out:** removing (T92); listing
or creating templates (no frontend task); COMPLIANCE; backend (FU-T89-1, OQ-T89-3).

## Files to Create

`features/admin/adminOperation_assignRoleTemplate_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `catalogue.ts`; censuses from failures (client census: a POST non-reader; T56: path
`…/role-templates/{templateName}`; T28 gate count; the two MFA-copy scans for the 409 line; credential-shape
`<Form>` count 3; key set).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- `'assignRoleTemplate'` joins `ActionName`, its own `OFFERED` gate, `KEYS`, `MESSAGE_ID`; a literal streamed `POST`.
- Its own field state, snapshot and refusal flag; `isSendableRoleName` reused for the name check (same server limits,
  measured).
- The step, guard, re-read and supersession are T89's.

## Open Questions

OQ-T91-1 (a second field: the one Kimi should challenge), OQ-T91-2 (copy), OQ-T91-3. No blockers.
