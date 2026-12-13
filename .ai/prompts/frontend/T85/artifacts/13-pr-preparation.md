<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T85 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T85): ADMIN and COMPLIANCE can suspend an account; COMPLIANCE by ID, seeing nothing of it (adminSuspendAccount, R27)
```

## Commit message

```
ADMIN suspends the account its lookup shows, unless SUSPENDED or DELETED
(the server's rule). COMPLIANCE, which may not look accounts up, gets an
ID-only form (owner's decision): the confirmation acts on the ID it was
opened for, the reply is settled on status alone and its body - email and
new state - is never read, and nothing happens while a request is in
flight. SubmitButton now carries aria-busy; it was silently dropped.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `features/admin/ComplianceAccountActions.tsx` | **new** |
| `features/admin/accountUuid.ts` | **new**, moved from `AccountLookup.tsx` |
| `features/admin/AccountLookup.tsx`, `AdminScreen.tsx` | suspend; COMPLIANCE's form |
| `app/ui/SubmitButton.tsx` | `aria-busy` |
| `features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | **new**, 23 cases |
| `i18n/catalogue.ts` | 12 keys |
| 3 earlier admin suites | COMPLIANCE "no lookup" re-anchored on the lookup button |
| 7 census suites | client census, T56, T28, credential shapes, design-system pins |

## Testing performed

Named **23 / 23**; whole **2900 / 2900**; `tsc` / `oxlint` 0 / 0; harness **31 / 31 killed**, one predicted survivor,
canary live; per-case 22 / 23.

## Next

**T86 — adminReinstateAccount** (`tasks.md:158`, R27): ADMIN and COMPLIANCE, joining both T85 surfaces.
