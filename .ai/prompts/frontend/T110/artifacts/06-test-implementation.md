<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T110 · Phase 6 — Test Implementation

## The suite

`features/invoices/paymentStateUpdatesWithoutReload.test.tsx` has **11 cases**.

- **Fake timers fake only `setInterval` and `clearInterval`,** the screen's one timer. `visibilityState` is stubbed.
- **The fetch answers from a script:** one step per read cycle, and the last step repeats.
- **The bodies are live,** from the T105, T106 and T108 captures. The pre-change ones are built and labelled: the
  OPEN invoices, and the SEEN payments before the reorg and the hold.

| AC | Cases | What |
|---|---|---|
| AC1 | 3 | <ul><li>SEEN → FINALIZED → ATTESTED with the invoice Open → Paid; the same `<h1>` node throughout, so no reload;</li><li>a reorg appears (Watching, plus the move back);</li><li>a hold appears (On hold for the payment and the invoice)</li></ul> |
| AC2 | 2 | <ul><li>a network failure, a 404, a 500 and a rejected body each keep the last good view with an empty region; the next good read applies;</li><li>a slow older read, released after a newer one applied, is dropped</li></ul> |
| AC3 | 2 | <ul><li>hidden: no request over two intervals; visible: an immediate read, and the interval resumes;</li><li>after unmount, no request over two intervals or on a `visibilitychange`; four calls in all (REACHED: the interval ran once first)</li></ul> |
| AC4 | 3 | <ul><li>no announcement on arrival; a change is announced; an unchanged refresh leaves the same `<p>` node;</li><li>with two payments only the changed one is announced, and a new payment is announced;</li><li>focus stays on an element elsewhere across an unchanged and a changed refresh (REACHED: the change applied)</li></ul> |
| AC5 | 1 | the record |

## Verified

- Named suite: 11/11.
- `tsc` 0, `oxlint` 0.
- Whole suite: **3654/3654** over 94 files (3643 + 11).
