<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T84 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T84): ADMIN can activate a pending account, after confirmation (adminActivateAccount, R27)
```

## Commit message

```
Activate is offered only on a shown account still PENDING_VERIFICATION - the
server 409s every other state, measured - and before Delete. Its
confirmation says the email will be marked verified without the holder
confirming it. A 200 shows the account Active and verified; 404, 403, 409
("no longer waiting for verification"), other and transport each get their
own line. T83's delete became one entry in an action table sharing the
step, the busy guard, the generation check and the announced outcome; T83's
suite passed unchanged. One literal client call per action, so the census
still sees, and correctly classifies, each.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | action table; Activate |
| `features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx` | **new**, 22 cases |
| `i18n/catalogue.ts` | ten keys |
| 5 earlier suites | client census, key set, T28 gate rows, T56 pin, sign-out excuse |

## Testing performed

Named **22 / 22**; whole **2877 / 2877**; `tsc` / `oxlint` 0 / 0; harness **23 / 23 killed**, one predicted
equivalent, canary live.

## Next

**T85 — adminSuspendAccount** (`tasks.md:157`, R27): **ADMIN and COMPLIANCE.** Blocked on OQ-T84-4.
