<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T119 · Phase 0 — Repository Understanding

## 1 · Sequence

**T117 and T118 are not built.** R38 (wallet monitoring) was dropped from the MVP (`tasks.md:180`, the
`requirements.md` note of 2026-10-21). They get no artifacts.

T119 is restated by `tasks.md:181-182`: it "shows the current state and `confirmations` truthfully (there is no
unknown-token outcome in the MVP)". T120 shows the count "without a 'required' number, because finality is the chain's
finalized marker".

## 2 · Where it lands

- The payment entry shows its status, its steps and the move back (T105, T106). **`confirmations` is not read or shown.**
- `PaymentResponse.confirmations` is a required integer (`payments.yaml:359, 375-376`).

## 3 · The live values, and a backend defect behind them

The live bodies (T105, T106 and T108 captures, VERBATIM):

| State | `confirmations` |
|---|---|
| SEEN | 1, 2, 3 (rising) |
| WATCHING after a reorg | 1 (kept from SEEN) |
| FINALIZED | **0** |
| ATTESTED | **0** |
| HELD after FINALIZED | **0** |

The cause, measured in source:
- crypto-service omits `confirmations` from `chain.tx.finalized` on purpose (`TxLifecyclePublisher.java:80-88`: "no
  durable source for it exists by the time finality is reached").
- payment-service's `markFinalizedIfCurrentState` (`PaymentRepository.java:98-106`) writes `p.confirmations =
  :confirmations` with the event's absent value, **so the count is reset to 0 at finality** and never recovers.

**FU-T119-1 (backend):** payment-service overwrites `confirmations` with 0 at FINALIZED. It should keep the last count.
Per standing practice it is recorded and left alone. It **does** shape this task: shown verbatim, every finalized or
attested payment would read "0 confirmations".
