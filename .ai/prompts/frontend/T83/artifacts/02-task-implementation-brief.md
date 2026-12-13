<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T83 · Phase 2 — Task Implementation Brief

## Task

**T83 — adminDeleteAccount** (`tasks.md:155`, R27).

## Purpose

An ADMIN can delete the account it has just looked up. The first destructive admin operation.

## Scope

**In:** a Delete action on T82's result, ADMIN only; its confirmation (per OQ-T83-1); the call; the new state and
the outcomes. **Out:** the other account actions (T84-T87); any backend change (OQ-T83-3, -4).

## Business Rules

R27 (ADMIN only), D-033, L6, L11.

## Locked Decisions

L4 (as scoped by D-033), L6, L11.

## Dependencies

T82's `AccountLookup` (its account state, generation counter, `StatusRegion`); `createAuthApi(tabSessionBoundary(navigate))`;
`ActionButton`; T79's confirmation pattern (`ApiKeysScreen.tsx:104-160`).

## Inputs

The press of Delete (and of Confirm) on the shown account.

## Outputs

The account's new state, or one outcome line.

## State Changes

Server: the account becomes `DELETED` (terminal, password cleared). Screen: the shown account updates.

## Files to Create

- `features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx`.
- Optionally `features/admin/AccountDelete.tsx` (Kimi's call).

## Files to Modify

`AccountLookup.tsx` (or the new module, kept under `features/admin/`); `catalogue.ts`; the client census (`DELETE`
row, reader); **T56's L4 pin** (`accountStatesProduce…test.tsx:536-542`): from "exactly one path literal" to
"exactly the one path, used by `GET` and `DELETE`, in this module"; the primitives census.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria

As Phase 1 §2. In detail:

| AC | Detail |
|---|---|
| AC1 | `["ADMIN"]`: Delete appears **only** with a shown result. `["COMPLIANCE"]`: no Delete anywhere, no `DELETE` sent |
| AC2 | The target is the **shown** account's `accountUuid`: editing the field after the lookup must not retarget it |
| AC3 | 200 renders the returned body (status word `admin.statusDeleted`); the found/updated line is announced |
| AC4 | 404 / 403 / 409 / other / transport → five lines naming the UUID; `problem+json` text never shown |
| AC5 | Busy word; second press ignored; generation shared with the lookup |
| Confirm (if OQ-T83-1 = yes) | Confirmation opens with focus on Cancel; Cancel sends nothing; only Confirm sends |

## Constraints

The body is parsed only on 200 (census `reader`). The UUID goes in the path through `params`. No token decode for
self-deletion (OQ-T83-3) unless the owner rules otherwise.

## Open Questions

OQ-T83-1 (confirmation, proposed yes), OQ-T83-2 (hide on `DELETED`, proposed yes), OQ-T83-3 (self-delete, no
client gate), OQ-T83-4 (backend: deleted accounts' tokens), OQ-T83-5 (undocumented 404/409). **No blockers** for
Phase 3.
