<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T105 · Phase 6 — Test Implementation

## 1 · The suite

`features/invoices/paymentForwardPathRendersInOrder.test.tsx`, **22 cases**, split **AC1 7, AC2 3, AC3 9, AC4 3**
(measured, `--reporter=verbose`).

| AC | What it holds |
|---|---|
| AC1 order, one current step | each of the six forward states: one entry, the status word (FINALIZED's "Finalized, receipt pending"), the `<ol>`'s six names in `agents.md:73` order, and the marked items equal to exactly `[[that index, 'step', 'font-semibold']]`. SEEN, FINALIZED and ATTESTED are live; CREATED, WATCHING and CONFIRMING are the live SEEN body with the state changed, because the server never enters them (00 §5). Also the step names word for word |
| AC2 truthful | ATTESTED: one `aria-current`, on Attested, and the other five carry **no attribute at all**. "pending" appears for FINALIZED only (live SEEN, FINALIZED and ATTESTED in turn). HELD: "On hold", no `<ol>`, no "pending" |
| AC3 the reader | two payments in server order, each with its own current step; six bad items (unknown, lower-case, an invoice state, no state, no `paymentUuid`, a numeric `paymentUuid`), each beside a good one, fail the whole read: the payments-failed line, no list, the invoice still shown; no payments renders nothing; one payments request |
| AC4 copy, record | the frozen copy (D5) word for word; no key name leaks with SEEN, FINALIZED and HELD all showing; `tasks.md:202` recorded |

**Fixtures.** Live 2026-12-19: one invoice paid with 1.0 of the local token, its payments polled every 250 ms through
SEEN, FINALIZED and ATTESTED (250 ms catches FINALIZED, which lasts about 0.25 s), and the invoice read after.
`detail()` asserts the invoice's own `dl` rendered before any case reads the payments.

## 2 · Verified

- `tsc` 0, and `oxlint` 0.
- The suite: 22/22.
- The whole suite: **3610/3610**, 89 files (3588 + 22).
