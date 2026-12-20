<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T115 · Phase 0 — Repository Understanding

## 1 · Where it lands

- **The receipt view** (T114) reads `GET /api/v1/receipts/{uuid}` only. The `ReceiptResponse` carries **no state**
  (`payments.yaml:305-352`), so today it cannot know the payment was held.
- **The invoice detail** shows a held payment *with* a receipt as "On hold" (T111). It does **not** link that receipt:
  T114 D2 links only at ATTESTED and left the HELD case to this task.
- **The payment carries the hold.** `PaymentResponse.state` is `HELD`, and `attestedAt` and `receiptUuid` are both set
  ("A HELD payment with no attestedAt was held before attestation", `history/dto/PaymentResponse.java:13`).

## 2 · The server never produces this state today (measured in source)

- `PaymentStateMachine.java:47` *permits* `ATTESTED → HELD`, citing "L11, a post-attest reorg".
- **No code performs it.** `PaymentService.applyReorged` (`:298-330`) walks back only CONFIRMING→SEEN and SEEN→WATCHING.
  Any other state is "stale" (R14) and is ignored.
- The only `→ HELD` write is `markHeldIfFinalized` (`:404-410`), which is R20's FINALIZED→HELD.
- Payment-service **L11** (`design.md:15`) says a reorg after ATTESTED "**MUST** raise an ops alert and move the
  payment to `HELD`".

**So the spec requires the transition, the state machine allows it, and nothing implements it.** This is recorded as
**FU-T115-1** (backend; per standing practice it is left alone until it blocks frontend work). It does not block this
task: the SPA is built against the contract's shape for this state.

## 3 · Evidence

**Not producible live.**
- The server never enters the state (§2).
- Anvil has also lost MockUSDC's code (T114 00 §3).

**The bodies are BUILT from the live T114 captures and labelled:**
- the ATTESTED payment with `state: 'HELD'`, `attestedAt` and `receiptUuid` kept;
- the receipt itself, unchanged. A hold rewrites nothing that was signed (L11: "rather than silently rewriting an
  attested record").
