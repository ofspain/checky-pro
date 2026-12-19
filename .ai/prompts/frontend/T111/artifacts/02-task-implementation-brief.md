<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T111 · Phase 2 — Task Implementation Brief

## Task
**T111 — HELD before attestation is neutral** (`tasks.md:209`, R56, L8).

## Purpose
A merchant whose payment a compliance check held is told it is on hold and that no receipt was issued. Nothing hints
at why.

## Scope
**In:** HELD with no receipt reads R56's neutral state.

**Out:**
- HELD with a receipt (T115);
- the receipt itself (T112-T114).

## The words (OQ-T111-1, owner; proposed (a))

- **(a)** The status reads **"On hold, no receipt issued"** (`paymentState.heldNoReceipt`) when `receiptUuid` is null.
  This is R56's wording, in sentence case, and parallels FINALIZED's "Finalized, receipt pending". `paymentState.held`
  ("On hold") stays for a HELD payment with a receipt (T115).
- **(b)** The status stays "On hold", and a separate field reads "Receipt: None issued".

## Reader
`receiptUuid`:
- absent or null is read as null (it is not in `required`, as `reorgedAt` was in T106);
- a string is kept;
- anything else fails the whole read.

## Files to Create
`features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx`.

## Files to Modify
- `InvoiceDetailScreen.tsx`.
- `paymentState.ts`, which gets a status-key function, because HELD's words now depend on `receiptUuid`.
- `catalogue.ts`.
- The older suites in 00 §4, wherever they assert HELD's exact status. Under (a), a no-receipt HELD now reads the
  new words; T108's ATTESTED-with-receipt body still reads "On hold".

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria
1. **The live T108 body** (FINALIZED → HELD, blocked sender, no receipt) reads "On hold, no receipt issued".
2. **Neutral:**
   - the entry's text and attributes contain none of "block", "sanction", "screen", "compliance", "risk", "flag",
     "reason" or "pending";
   - the body's `fromAddress` (the blocked sender) appears nowhere on the screen.
3. HELD with a `receiptUuid` still reads "On hold" (T115 builds on it).
4. A `receiptUuid` that is neither a string nor null fails the read; an absent one reads as null.
5. The frozen words; the record.

## Constraints
No second request. Under (a) the T110 announcement uses the same status words, which is consistent by construction.

## Open Questions
OQ-T111-1, above.
