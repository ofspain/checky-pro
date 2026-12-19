<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T106 · Phase 0 — Repository Understanding

## 1 · Where it lands

T105 (ae9e4966) built the payment view: `InvoiceDetailScreen`'s payments section.
- `readPayments` requires `paymentUuid` and a payment `state`.
- `PaymentEntry` renders a "Status" line and, off HELD, a `StepList` of the six forward steps with only the current
  one marked (OQ-T105-1, option a).
- **No timestamp is read.** `reorgedAt` is in every payment body and nothing uses it yet.

Files this task touches: `InvoiceDetailScreen.tsx` (reader and `PaymentEntry`), `paymentState.ts`, `catalogue.ts`,
and the T105 suite's pins. The patterns are T105's (live bodies, a reader that fails the whole read, catalogue copy,
one live region).

## 2 · Measured (2026-12-19, local stack)

**A real reorg, induced on anvil.**
1. `evm_snapshot`, then create an invoice and pay it.
2. SEEN (1) appears after 4 s; `anvil_mine` adds 3 blocks.
3. `evm_revert` to the snapshot (the transfer's block is gone), then `anvil_mine` 8.

| Where | What |
|---|---|
| API | SEEN (1) → **WATCHING** (1) |
| `payments.verification_records` | ∅→SEEN (1); **SEEN→WATCHING** |
| WATCHING body | `state` "WATCHING", **`reorgedAt` set**, **`seenAt` kept**, `amount` "0", `confirmedAt` null |

**CONFIRMING → SEEN, this task's transition, cannot be produced live.** No payment ever enters CONFIRMING (T105 00 §5).

**The cause, found now (FU-T105-1):** each time, the payment service logged
`Ignoring chain.tx.confirmed … no known payment` about 20 ms **before** the payment's SEEN row was written. For
example, 18:36:20.859 is the ignore and 18:36:20.880 is the SEEN. The confirmation event races ahead of the
payment's creation, and is never retried, so `markConfirmingIfSeen` never runs. This is in the backend; per standing
guidance it is left alone unless it blocks frontend work.

**What a CONFIRMING → SEEN body is, from the code.** `PaymentRepository.markSeenIfConfirming` (`:111-121`) sets
`state` SEEN and `reorgedAt`, and "`seenAt`/`confirmedAt` are deliberately left untouched". The body is the SEEN body
plus a non-null `confirmedAt` and `reorgedAt`. The reorg edges are exactly CONFIRMING → SEEN and SEEN → WATCHING
(`PaymentStateMachine.java:42-43`). So a payment whose state is SEEN and whose `reorgedAt` is set can only have come back from
CONFIRMING. A later forward move keeps `reorgedAt`, because it is historical.

## 3 · Unknowns

- **How "the backward move is shown as it happened"** with only the current state and timestamps on the wire. See 02,
  OQ-T106-1.
- The contract does not document `reorgedAt`'s meaning beyond its name. I do not know whether the SPA may rely on
  the edge set above, which is the server's code, not its contract.
