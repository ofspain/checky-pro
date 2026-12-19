<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T103 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**; accepted. Its AC split is right (3/3/8/1/2). Two slips, none touching the verdict:
- "Click and Enter tested", with `userEvent.focus()` and `userEvent.keyboard('{Enter}')`: **neither appears in the suite**
  (`grep -c userEvent` is 0), and `user-event` is not a dependency. 09 §1 already corrected this once; 04 §1 (2.7)
  says why the suite pins a native, focusable `<a href>` instead;
- it places the bad-id cases under AC1 and the import scan under AC5: both are **AC3**.

## 1 · The task, clause by clause

> **103. Invoice detail from list.** Selecting a list row opens its detail view. Verifies `invoiceDetailOpensFromList`.
> Cites R31. Blocked on Q2. — `tasks.md:198`

| Clause | Where it is met | Verdict |
|---|---|---|
| A list row | each row of T98's list holds a "View invoice" `TextLink`, in the row's own `li` (AC1) | **MET** |
| Selecting it | a native, focusable `<a href>`, activated after taking focus (AC2) | **MET** |
| Opens its detail view | lands on `/app/invoices/<that id>`, heading focused, that invoice's reads only (AC2) | **MET** |
| (and nothing else) | an id the detail screen would refuse gets no link, through one `isInvoiceId` both screens import; `../admin` cannot become a path (AC3) | **MET** |
| "Blocked on Q2" | stale since `tasks.md:171-174` (2026-10-21) | **N/A** |
| Its named test | 17 cases | **MET** |

## 2 · What T103 hands on

- **T104** (create form) can land a new invoice on its detail screen through the same `INVOICE_DETAIL_PATH` and
  `isInvoiceId`.
- **T105+** (payment state) render on a screen a merchant can now reach from the list.

## 3 · Owner items

None new. **Carried:** OQ-T98-7, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4,
OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates (rerun 2026-12-19)

`tsc` 0, `oxlint` 0, **3513 / 3513**, 87 files. Harness 12 / 12, 0 disagreements; per-case 16 / 17.

## 5 · Verdict

**PASS.**
