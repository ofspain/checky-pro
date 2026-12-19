<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T103 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T103): each invoice in the list opens its detail view (R31)
```

## Commit message

```
Each row of the invoice list holds a "View invoice" link to
/app/invoices/<its id>, built from INVOICE_DETAIL_PATH at render. Only an
id the detail screen would accept becomes a path: one isInvoiceId, now
shared by both screens, refuses a padded or malformed id (an unchecked
"../admin" resolves to /admin). Such a row keeps its fields and gets no
link; the rest of the list is unaffected.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **17 / 17**; T98 **63 / 63**; whole **3513 / 3513**; `tsc` / `oxlint` 0 / 0; harness **12 / 12 killable
killed**, no survivors, canary live, 0 disagreements; per-case 16 / 17.

## Next

T104 (`tasks.md:199`): the create form submits through the generated client only.
