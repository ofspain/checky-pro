<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T104 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T104): a merchant creates an invoice through the generated client (R31, L6)
```

## Commit message

```
The invoices screen carries a create form: a chain (a native radio group,
the new ChoiceGroup and ChoiceOption primitives), the token contract and
its decimals, an amount typed as a decimal, the pay-to address and an
optional reference. The amount is sent as base units built by string
shifting (toBaseUnits, L7). The body carries exactly the contract's keys,
through createPaymentsApi only (L6).

Local refusals send nothing, mark every refused field and move focus to the
first. A 400's violation field names choose which of our own lines to show,
and its messages are never shown. Every other answer is one not-created
line, and typed values are kept. One submission at a time. A 201 opens the
new invoice; a 201 with an unusable id re-reads the list.

No /app/invoices/new: L14 lists the route set verbatim (OQ-T104-2).
```

## Files

| Production | Tests |
|---|---|
| `app/ui/ChoiceGroup.tsx`, `app/ui/ChoiceOption.tsx` (new), `app/ui/index.ts` | `features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx` (new, 71) |
| `features/invoices/InvoiceCreateForm.tsx` (new), `InvoicesScreen.tsx`, `amount.ts` | design-system, census, credential, sign-out, `AMOUNT_MODULES` and text-pin suites (05 §3) |
| `i18n/catalogue.ts` | |

## Verification

- `tsc` 0, and `oxlint` exit 0.
- Whole suite: **3587/3587**, 88 files.
- Harness: 55 rows, 52/52 own killed, equivalents 20 and 24.
- Per-case coverage: **68/71**.

## Carried

- **Owner:**
  - OQ-T104-1, the chain picker, open to override;
  - **OQ-T104-2**, the create route;
  - OQ-T98-7.
- **Backend:** FU-T104-1 (a transient 401 on POST) and FU-T104-2 (a bad address gives 503, not 400).
