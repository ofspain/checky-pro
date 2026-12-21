<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T128 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T128): refuse an invoice list holding another merchant's row (R36)
```

## Commit message

```
The server scopes the list by the token's `sub`. The screen now checks it:
if any row's merchantAccountUuid is not that `sub`, or the `sub` cannot be
read, the whole read fails with the existing line. auth/roles.ts alone may
read `sub`, to compare it only; the T30 guard pins that.
```

## Files

- **Production:** `auth/roles.ts`, `features/invoices/InvoicesScreen.tsx`.
- **New suite:** `features/invoices/merchantSeesOnlyOwnHistory.test.tsx`, 18 cases.
- **Changed tests:** the token `sub` in five list suites; T30's guard (+2 cases); one reason text.

## Verification

Whole suite 3916/3916, `tsc` 0, `oxlint` 0 (Kimi, Phase 11). Harness 13/13 and the canary. Per-case 18/18.
