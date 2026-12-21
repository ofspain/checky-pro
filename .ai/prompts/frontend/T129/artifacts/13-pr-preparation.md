<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T129 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T129): export attested transactions as the server's CSV (R36)
```

## Commit message

```
A form on the invoices screen takes two UTC days and sends one GET naming
only from, to and format; the server scopes it by the bearer. The CSV is
saved byte for byte. Nothing is saved after leaving the screen, or once the
tab holds another token.
```

## Files

- **Production:** `features/invoices/ExportForm.tsx` (new), `InvoicesScreen.tsx`, `i18n/catalogue.ts`.
- **New suite:** `features/invoices/exportRequestScopedToMerchant.test.tsx`, 33 cases.
- **Changed tests:** inventory rows and counts in seven suites (06 §2).

## Verification

Whole suite 3966/3966, `tsc` 0, `oxlint` 0 (Kimi, Phase 11). Harness 28/28 and the canary. Per-case 33/33. The save step ran
in real Chrome.
