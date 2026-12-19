<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T111 · Phase 0 — Repository Understanding

## 1 · Where it lands

A HELD payment reads "On hold" (`paymentState.held`, T105 D3), whatever preceded it (T108), and never "pending"
(T109). **Nothing says whether a receipt was issued.** R56 wants a hold **before attestation** to read "on hold, no
receipt issued" (`requirements.md:145-147`). A hold **after** attestation shows alongside the receipt; that is T115.

## 2 · What tells the two apart

From `contracts/api/payments.yaml:412-420`:
- `attestedAt` is a nullable date-time.
- `receiptUuid` is nullable, documented as "The signed receipt … **Null until attested.**"

Neither is in `required` (`:359-360`). The claim R56's copy makes is about the **receipt**, so `receiptUuid` decides:
- HELD with `receiptUuid` null is "no receipt issued";
- HELD with it set is T115's case.

The reader does not read `receiptUuid` yet.

## 3 · Live evidence

T108's capture is exactly R56's case:
- a payment from the sender local screening blocks, FINALIZED → HELD;
- `attestedAt` and `receiptUuid` both null;
- the invoice HELD.

**The body carries no reason field.** The nearest thing to one is `fromAddress`, which holds the blocked sender. The view
renders neither.

## 4 · What changes for older suites

**Status words:**
- T105's minimal HELD case asserts the status equals "On hold" (`paymentForwardPathRendersInOrder.test.tsx:241`).
- T108 asserts the same for five bodies (`heldFromAnyStateShown.test.tsx:192`). Four of them have no receipt.
- T110's hold case asserts it too (`paymentStateUpdatesWithoutReload.test.tsx:315`).

**Substring checks:** T109's count of "On hold" and T108 AC3's `toContain` hold if the new words still contain
"On hold".
