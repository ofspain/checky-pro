<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T82 · Phase 2 — Task Implementation Brief

## Task

**T82 — adminGetAccount** (`tasks.md:154`, R27).

## Purpose

An ADMIN can look an account up by its UUID and see its state. It is the first operation inside the admin area, and
it makes L4's D-033 carve-out live.

## Scope

**In:** a lookup on `AdminScreen` for ADMIN only; validation; the call; the result and its outcomes. **Out:** acting
on the account (T83-T87); search (no endpoint exists).

## Business Rules

R27 (ADMIN only), D-033, L6, L11.

## Locked Decisions

L4 (as scoped by D-033), L6, L11.

## Dependencies

`auth/roles.ts` (`currentRoles`), `createAuthApi(tabSessionBoundary(navigate))`, `TextField`, `SubmitButton`,
`Form`, `FieldList`, `FieldListItem`, `Timestamp`, `StatusRegion`.

## Inputs

An account UUID typed by the operator.

## Outputs

The account's fields, or one outcome line.

## State Changes

None server-side. Screen state only.

## Files to Create

- `features/admin/AccountLookup.tsx` (or inside `AdminScreen`; Kimi's call).
- `features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AdminScreen.tsx`; `auth/roles.ts` (`hasRole(roles, name)` if useful); `catalogue.ts`; census suites;
**T56's AC6 pin** (it is written to fail here: rewrite it as "exactly one admin endpoint is fetched, from exactly
one module").

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

As Phase 1 §2. In detail:

| AC | Detail |
|---|---|
| AC1 | `["ADMIN"]`, `["ADMIN","COMPLIANCE"]`: the lookup renders. `["COMPLIANCE"]`: the admin screen renders and **no lookup field, no button, no request**. Others: T81's redirect (cited, not re-tested) |
| AC2 | Validation: RFC 4122 text form, case-insensitive, trimmed; anything else → "Enter an account ID" style line, **no request** |
| AC3 | Status: `PENDING_VERIFICATION`, `ACTIVE`, `LOCKED`, `SUSPENDED`, `DELETED` → five catalogue words; `emailVerified` → two; an unknown status → a neutral "Unknown" word, never the raw string |
| AC4 | Lines name the UUID looked up; never echo server `title`/`detail` |
| AC6 | A second lookup supersedes the first (generation counter, as T77's list) |

## Constraints

The body is parsed only on 200 (census row `reader`). The UUID goes in the path through the client's `params`,
never by string concatenation.

## Open Questions

OQ-T82-1 (email: proposed shown), OQ-T82-2, OQ-T82-3.
