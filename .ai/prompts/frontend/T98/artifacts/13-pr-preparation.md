<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T98 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T98): a merchant's invoices, states by name and amounts scaled from base units (R31)
```

## Commit message

```
The first payments screen. A generated payments client sits behind the
session boundary; /app/invoices is MERCHANT's, linked from the banner.
Each invoice shows its reference, state (Open ... On hold, never
"pending"), amount scaled from base units by string shifting alone,
token, chain and creation time. One older assertion (T73's bootstrap
role case) is narrowed to what R10 protects, for the owner (OQ-T98-7).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **63 / 63**; whole **3334 / 3334**; `tsc` / `oxlint` 0 / 0; harness **46 / 46 killable killed**, two equivalent,
canary live; per-case 61 / 63.

## Next

T99 (`tasks.md:194`): the amount from the string as received, never as a JS number.
