<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T109 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): freeze after 2.1-2.4 |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | duplicate T108's live pair, cited | **Accepted** (D1) |
| 2.2 | "On hold" exactly twice; this depends on both catalogue words | **Accepted** (D2). The dependence is the point: if either word changes, the case says so |
| 2.3 | scan attributes too | **Accepted, widened:** **every** attribute of every element, not a list of accessible-name ones. A list can miss one (D2) |
| 2.4 | the catalogue scan is an allowlist and fails on any new "pending" | **Accepted** (D2) |
| 2.5 | no restating 00 §1 | **Accepted** |
| 2.6 | a failing case is fixed in `catalogue.ts` or `InvoiceDetailScreen.tsx` only | **Accepted** (D3) |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `features/invoices/heldNeverLabelledPending.test.tsx`, on T108's live HELD invoice and HELD payment, duplicated with their capture cited |
| D2 | **Cases:** <ul><li>the whole screen: "On hold" occurs exactly twice (REACHED), then `document.body.textContent` has no /pending/i;</li><li>no attribute value of any element in `document.body` matches /pending/i;</li><li>the keys of `invoice.*`, `invoices.*` and `paymentState.*` whose value matches /pending/i are exactly `['paymentState.finalizedStatus']`;</li><li>the record</li></ul> |
| D3 | No production change expected |
