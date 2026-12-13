<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T87 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T87): ADMIN and COMPLIANCE can clear a lockout (adminUnlockAccount, R27)
```

## Commit message

```
ADMIN unlocks the account its lookup shows when it is LOCKED, and the page
shows whatever status comes back. COMPLIANCE's action table gains Unlock,
its reply unread. The server answers 200 in every state, so every line names
the operation - "Any lockout on account X has been cleared." - which is true
whether or not the account was locked; a case holds that wording itself.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **22 / 22**; whole **2946 / 2946**; `tsc` / `oxlint` 0 / 0; harness **18 / 18 killable killed**, one equivalent,
two predicted survivors, canary live; per-case 21 / 22.

## Next

**T88 — getEffectiveRoles** (`tasks.md:160`).
