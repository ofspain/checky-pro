<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T86 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T86): ADMIN and COMPLIANCE can reinstate a suspended account (adminReinstateAccount, R27)
```

## Commit message

```
ADMIN reinstates the account its lookup shows when it is SUSPENDED; the 200
shows what it became (ACTIVE, or PENDING_VERIFICATION if never verified).
COMPLIANCE's ID form becomes an action table - Suspend, Reinstate - with no
submit button: each action opens its own step on a snapshot of the ID, Enter
only validates, one request at a time, and no reply body is ever read.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | reinstate |
| `features/admin/ComplianceAccountActions.tsx` | action table |
| `features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx` | **new**, 24 cases |
| `features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | Suspend pressed as an action button; snapshot message pinned |
| `i18n/catalogue.ts` | 11 keys |
| 5 census suites | client census, T56, T28, sign-out, key set |

## Testing performed

Named **24 / 24**; whole **2924 / 2924**; `tsc` / `oxlint` 0 / 0; harness **31 / 31 killed**, one predicted survivor,
canary live; per-case 23 / 24.

## Next

**T87 — adminUnlockAccount** (`tasks.md:159`, R27): joins both action tables.
