<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T89 · Phase 2 — Task Implementation Brief

## Task

**T89 — assignRole** (`tasks.md:161`, R27).

## Purpose

ADMIN gives the shown account a role by name, confirms it, and sees the Roles row re-read.

## Scope

**In:** a role-name field and Assign on the ADMIN lookup result; the confirm step; outcomes; the re-read.
**Out:** removing (T90), templates (T91-T92), picking from a list (T94); COMPLIANCE; backend (FU-T89-1, OQ-T89-3).

## Business Rules

R27, T83 D3-D6, L4, L6, L11.

## Files to Create

`features/admin/adminOperation_assignRole_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AccountLookup.tsx`, `catalogue.ts`; censuses from failures (client census: a `POST` that reads nothing, `204`;
T56 pin: path `…/roles/{roleName}`).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

Phase 1 §2.

## Constraints

- A literal `POST '/admin/accounts/{accountUuid}/roles/{roleName}'` in its own statement.
- It shares the actions' one-in-flight guard and `generation`: a lookup supersedes it.
- The re-read after a 204 goes through T88's `loadRoles`, so a later lookup still supersedes the re-read.
- The role name is a path parameter: confirm the generated client encodes it (U2) before relying on it.

## Open Questions

OQ-T89-1 (typed name: the one Kimi should challenge), OQ-T89-2 (copy), OQ-T89-3 (not on DELETED), OQ-T89-4,
OQ-T89-5. No blockers.
