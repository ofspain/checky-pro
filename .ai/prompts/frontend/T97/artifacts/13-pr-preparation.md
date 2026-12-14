<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T97 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T97): ADMIN and COMPLIANCE read the audit trail (listAuditEvents, R27)
```

## Commit message

```
The audit trail, newest first, a page at a time by the server's own
first/last flags, optionally for one account (owner: COMPLIANCE too).
Page size and order stay the server's: neither is ever sent, since an
unknown sort is a 500. Every admin suite answers the new arrival read
apart; five pin counts or spies that the new section touches, each
recorded.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **47 / 47**; whole **3269 / 3269**; `tsc` / `oxlint` 0 / 0; harness **41 / 41 killable killed**, one equivalent,
canary live; per-case 44 / 47.

## Next

R27 is complete. Next is `tasks.md:170` (see `00` of the next task).
