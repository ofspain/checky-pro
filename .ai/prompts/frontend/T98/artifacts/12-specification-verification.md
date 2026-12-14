<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T98 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**. It states 48 rows and 46 killable, then repeats Phase 8's "45 / 45" in its summary and
calls the gap a counting discrepancy. That is right: row 48 is pass 2's and was killed (09 §1). Its strengths are
accurate, with one compression. Strength 6 says the suite "removes the boundary". The suite asserts the bearer header;
it is harness row 9 that removes the boundary, and the suite then fails. Nothing to correct in the code.

## 1 · The task, clause by clause

> **98. Invoice list states.** The list shows each state from OPEN to HELD by name. Verifies
> `invoiceListShowsStatesAndDecimalStringAmounts`. Cites R31. — `tasks.md:193`

| Clause | Where it is met | Verdict |
|---|---|---|
| The list shows each state, OPEN to HELD, by name | six catalogue words through `STATE_KEYS`; AC3; rows 14-16 | **MET** |
| Amounts as decimal strings (the test's name; R31) | `scaleBaseUnits`, string shifting only (L7, `agents.md:70-72`); AC4; rows 39, 41-45, 47 | **MET** |
| Its named test | 63 cases | **MET** |
| L6: through the generated client | `payments.ts` reproduced byte for byte; `createPaymentsApi`; AC6 | **MET** |
| L8: HELD never "pending" | "On hold"; the key/value scan; row 46 | **MET** |

## 2 · What T98 leaves to its siblings

| Task | Its subject, built on T98 |
|---|---|
| T99 | the amount from the string as received, never a JS number (the reader's `^[0-9]+$` and the scaler are in place) |
| T100, T101 | the shortfall and excess: the invoice carries no discrepancy amount; the payment does |
| T102 | EXPIRED shown as expired, not open (the word is in place) |
| T103 | a list row opens its detail (`invoices/:id` still has no element) |
| T104 | create through the generated client |
| T131-T133 | the scaler as their own subject |

## 3 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R31 (states, amounts) | `InvoicesScreen`, `amount.ts`, the payments client, the MERCHANT gate | live: all six states, 403 for ADMIN/USER, merchant isolation, decimals 0-255 | AC1-AC6 ×63, plus 2 in `generatedClientCompiles` |

## 4 · Carried

**OQ-T98-7 (owner)**, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1; local probe roles, templates and invoices.

## 5 · Final gates

`tsc` 0, `oxlint` 0, **3334 / 3334**, 82 files.

## 6 · Verdict

**PASS.**

## 7 · Correction (after closing)

T98's statement is at **`tasks.md:193`**, not 194 (194 is T99). `00`, `02`, this file and the named suite's header said
194 and are corrected. Kimi's `03`, `08` and `11` copied the wrong number and are left as written.
