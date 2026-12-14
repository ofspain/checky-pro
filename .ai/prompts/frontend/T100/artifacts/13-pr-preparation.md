<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T100 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T100): an underpaid invoice shows what was paid and exactly what is short (R31)
```

## Commit message

```
The invoice detail screen at /app/invoices/:id - the invoice.created
email's link, blank until now - reads the invoice and its payments.
When the invoice is UNDERPAID and exactly one payment says so, it shows
Paid and Short by, subtracted with BigInt and scaled by the invoice's
decimals. A malformed id sends nothing; a 404 reads "No invoice was
found."; a failed payments read leaves the invoice up and says so.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **89 / 89**; whole **3449 / 3449**; `tsc` / `oxlint` 0 / 0; harness **36 / 36 killable killed**, three equivalent
survivors, canary live, 0 disagreements; per-case 85 / 89.

## Next

T101 (`tasks.md:196`): an overpaid invoice shows the excess.
