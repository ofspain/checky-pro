<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T111 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7) |
| **Owner items** | **OQ-T111-1 is frozen as proposed, (a), open to override.** It was put to the owner with both options when Phases 0-2 were reported; the reply was "kimi done" |

## 1 · Kimi's findings

| § | Finding | Verdict |
|---|---|---|
| 2.1 | lock (a), `paymentState.heldNoReceipt` | **Accepted** (D1) |
| 2.2 | the reader reads `receiptUuid` | **Accepted** (D2) |
| 2.3 | `statusKey(state, receiptUuid)` | **Accepted** (D3) |
| 2.4 | the older suites | **Accepted**, measured at Phase 5 (D5) |
| 2.5 | the forbidden-word scan, and `fromAddress` nowhere | **Accepted** (D4) |
| 2.6 | the T110 announcement uses the new words | **Accepted** (D4) |
| 2.7 | `receiptUuid` matters for HELD only | **Accepted** (D3) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `paymentState.heldNoReceipt` = "On hold, no receipt issued". `paymentState.held` = "On hold" remains, for a HELD payment with a receipt |
| D2 | **Reader.** `receiptUuid` absent or null → null; a string is kept; anything else fails the whole read |
| D3 | `statusKey(state, receiptUuid)` in `paymentState.ts`. HELD with no receipt → `heldNoReceipt`; anything else → `STATUS_KEYS[state]`. It is used by `PaymentEntry` and by T110's announcement |
| D4 | **Tests,** `features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx`: <ul><li>the live T108 body reads the new words;</li><li>the entry's text and every attribute contain none of block/sanction/screen/compliance/risk/flag/reason/pending;</li><li>its `fromAddress` appears nowhere in the document's text or attributes;</li><li>a HELD body with a `receiptUuid` reads "On hold";</li><li>non-HELD states are unchanged by a `receiptUuid`;</li><li>reader: bad types fail, absent is null;</li><li>polling a SEEN → no-receipt HELD announces the new words once;</li><li>the frozen words;</li><li>the record</li></ul> |
| D5 | Older suites change only where they assert a no-receipt HELD's exact status |
