<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T83 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T83): ADMIN can delete the looked-up account, after confirmation (adminDeleteAccount, R27)
```

## Commit message

```
Delete is offered on the account the lookup shows - never on one already
DELETED, never to COMPLIANCE - and targets that account, not whatever the
field says now. It asks first (focus on Cancel; "This cannot be undone"),
then sends DELETE /admin/accounts/{uuid}. A 200 shows the new state; 404,
403, 409 (already deleted), other and transport each get their own line
naming the account, and clear the shown details, which may no longer be
true. Every outcome, the success included, is announced and focused. A
lookup supersedes a delete in flight, and the guard is released either way.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | delete, confirmation, outcomes |
| `features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx` | **new**, 21 cases |
| `i18n/catalogue.ts` | ten keys |
| 4 earlier suites | client census, key set, T28 copy and gate rows, T56 pin |

## Testing performed

Named **21 / 21**; whole **2855 / 2855**; `tsc` / `oxlint` 0 / 0; harness **24 / 24 killed**, two predicted
equivalents, canary live.

## Open, carried

**OQ-T83-4** (backend), OQ-T83-3, OQ-T83-5, OQ-T82-1/2/3, D6; OQ-T79-2, OQ-T79-3, `design.md:131`, OQ-T74-4,
OQ-T74-5, OQ-T75-3, OQ-T76-1, OQ-T76-3.

## Next

**T84 — adminActivateAccount** (`tasks.md:156`, R27).
