<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T108 · Phase 0 — Repository Understanding

## 1 · Where it lands

T105-T107 built the payment view. **HELD already renders:** status "On hold" (`paymentState.held`) and **no step
list** (T105 D3; `PaymentEntry`'s `step = state === 'HELD' ? null : …`). The moved-back line shows when `reorgedAt`
is set, in any state (T106). Nothing in the view reads `finalizedAt`, `attestedAt` or `receiptUuid`.

## 2 · Measured (2026-12-19, local stack)

**FINALIZED → HELD, live.** `bin/chain pay-blocked` sends from the address local screening blocks; then finalize.

| Where | What |
|---|---|
| API | SEEN (1) at 7 s → **HELD** at 15 s |
| `verification_records` | ∅ → SEEN, SEEN → FINALIZED, **FINALIZED → HELD** |
| HELD body | `state` HELD, `seenAt` and **`finalizedAt` set**, `attestedAt`/`receiptUuid` null, `amount` "1000000", `fromAddress` the blocked sender |
| Invoice | `state` **HELD** |

**ATTESTED → HELD (a reorg after attestation, L11): not produced.** An ATTESTED payment was still ATTESTED 45 s
after an 80-block `anvil_reorg`. Not chased. Its body, from the code, is the ATTESTED body with `state` HELD:
`attestedAt` and `receiptUuid` set.

**The stack, repaired on the way:** `evm_revert` and `anvil_reorg` had put anvil's block timestamps 133 s behind
wall-clock time. Crypto scans from the watch's `createdAt`, so new transfers were skipped. That caused T107's slow
SEENs. `evm_increaseTime` fixed it.

## 3 · Spec vs server

- **`agents.md:74`:** "`HELD` may be entered from any state". **`PaymentStateMachine.java:20-25,46-48`:** only
  FINALIZED → HELD and ATTESTED → HELD, an owner decision recorded in the payment service.
- The SPA reads only `state`, so it shows HELD the same way whatever preceded it. Building for "any state" costs
  nothing and is what the frontend spec says. **Not an owner item:** the two documents agree on every body the
  server can send.

## 4 · What can go wrong at HELD

A HELD body carries the evidence of what came before: `finalizedAt`, or `attestedAt` and **`receiptUuid`**. A view
that drew from those fields would show HELD as something it is not ("Finalized", "Attested", a receipt). T112+ owns
the receipt; T111 owns HELD's neutral copy.
