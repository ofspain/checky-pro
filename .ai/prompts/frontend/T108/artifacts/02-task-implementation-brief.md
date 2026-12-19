<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T108 · Phase 2 — Task Implementation Brief

## Task
**T108 — HELD from any state** (`tasks.md:206`, R32, L8).

## Purpose
A merchant whose payment is on hold sees "On hold" as where it stands, however far it had got.

## Scope
**In:** a named suite pinning HELD's rendering over bodies from every preceding state. **No production change**
expected; a failing case's fix is in `InvoiceDetailScreen.tsx` only.

**Out:**
- "never pending" (T109), beyond what T105 already pins;
- HELD's neutral copy (T111);
- the receipt (T112+);
- ATTESTED → HELD live (00 §2).

## Inputs
- The **live** FINALIZED → HELD body (00 §2).
- **Built** bodies, labelled, one per preceding state, from the code. Each is the measured body with the earlier
  state's fields:
  - WATCHING and CREATED: `seenAt` null.
  - SEEN: `seenAt`.
  - CONFIRMING: plus `confirmedAt`.
  - ATTESTED: plus `attestedAt` and `receiptUuid`.
  - A reorged one: plus `reorgedAt`.

## Outputs
None new.

## Files to Create
`features/invoices/heldFromAnyStateShown.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria
1. **Live:** status "On hold"; no step list in the entry; the entry's labels are exactly Status.
2. **Every built predecessor:** the same. For the reorged one, the labels are Status + Moved back (T106).
3. **L8:** no entry's text contains any forward step's name or the FINALIZED status line ("Finalized, receipt
   pending"), and none shows a receipt or a link, even with `receiptUuid` set.
4. The `tasks.md` record.

## Constraints
No second request. Do not restate T105's HELD case: that one covers the minimal body. This suite covers the
predecessors' evidence.

## Open Questions
None for the owner.
