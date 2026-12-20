<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T113 · Phase 0 — Repository Understanding

## 1 · What already asserts it (per "nothing asserts this vs HERE")

| Case | Covers |
|---|---|
| `paymentForwardPathRendersInOrder.test.tsx:191` | the live FINALIZED body's status reads `paymentState.finalizedStatus` |
| `…:292` (T105 frozen copy) | `finalizedStatus` = "Finalized, receipt pending", hand-typed |
| `heldNeverLabelledPending.test.tsx:191` | only `finalizedStatus` says "pending" |
| `heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx:202` | FINALIZED keeps its words, receipt or not |
| `paymentStateUpdatesWithoutReload.test.tsx:401,418` | the live announcement uses them |
| `receiptNotShownBeforeAttested.test.tsx` | FINALIZED, even carrying a `receiptUuid`, reads them and shows no receipt |

## 2 · What nothing asserts

**That the words are the spec's.** R33 (`requirements.md:128-129`) and `agents.md:75` both quote "finalized, receipt
pending". T105's pin is hand-typed from those, so if the spec's phrase changed, every case above would stay green.
Per "recited tables are wrong", the pin should be **derived from the spec text**.
