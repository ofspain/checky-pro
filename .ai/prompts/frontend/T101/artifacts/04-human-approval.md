<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T101 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until 2.1 (the state-matching rule) is clarified" |
| **Owner items** | none new |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | `discrepancyOf` needs an explicit state-matching rule | **Accepted** (D1) |
| 2.2 | T100's edited case must keep its UNDERPAID fixture | **Moot: T100's suite is not edited at all.** Measured: its "%s reads by its name" case (`underpaymentDiscrepancyShown.test.tsx:313`) gives an OVERPAID invoice the live UNDERPAID payment. Under D1 that pair is a mismatch and shows nothing, so the case passes unchanged. OQ-T101-2 is withdrawn; AC3 becomes "T100's suite passes as it stands", with no exception |
| 2.3 | An equal OVERPAID payment | **Already AC2** ("equal"); made explicit in D3 |
| 2.4 | Test "never both" | **Accepted** (D4) |
| 2.5 | The exact keys | **Accepted** (D2) |
| 2.6 | "Blocked on Q2" | **Already resolved, and recorded in 00's header**: `tasks.md:171-172`, the note of 2026-10-21 |
| 2.7 | The payments-failure line must be neutral | **Already so**: `invoice.paymentsFailed` is "The payments could not be loaded." (`catalogue.ts:766`), naming neither direction. Reused verbatim |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **`discrepancyOf(invoice, payments)`** replaces `shortfallOf`. It returns `null` unless: the invoice is UNDERPAID or OVERPAID; there is exactly one payment; its `amountDiscrepancy` **equals the invoice's state**; its amount is not null; its decimals equal the invoice's. Then: UNDERPAID → `{ kind: 'short', paid, difference: invoice − payment }` when that is positive; OVERPAID → `{ kind: 'over', paid, difference: payment − invoice }` when that is positive. Otherwise `null`. Both differences come from `baseUnitDifference`, the operands ordered by kind |
| D2 | **Copy.** "Paid" reuses `invoice.paidLabel`; one new key, `invoice.overByLabel` "Over by". Amounts are values, never copy |
| D3 | **AC2's no-excess cases**, each on an OVERPAID invoice: no payments; two; unmarked; UNDERPAID-marked; a null amount; other decimals; **equal**; less |
| D4 | **Never both:** the live UNDERPAID pair shows Short by and not Over by; the live OVERPAID pair shows Over by and not Short by; an OVERPAID-marked payment on an UNDERPAID invoice shows neither |
| D5 | **Fixture:** the overpaid pair measured on 2026-12-14 (an invoice for 1.0, paid 1.5), its bodies re-captured from the local stack, verbatim. Exact cases at 0 decimals, 2^53 neighbours and `2^256 − 1` |
| D6 | Named suite `features/invoices/overpaymentDiscrepancyShown.test.tsx`; `tasks.md` records T101. **T100's suite is unchanged** |
