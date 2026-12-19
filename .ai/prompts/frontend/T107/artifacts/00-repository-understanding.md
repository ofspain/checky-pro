<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T107 · Phase 0 — Repository Understanding

## 1 · Where it lands

T106 (81a925e3) already renders every reorg reversal. `PaymentEntry` shows "Moved back by a chain reorganisation"
with `reorgedAt` for any payment whose `reorgedAt` is set, in any state, and names no earlier state (OQ-T106-1 a).
T105's path marks only the current step.

**What already asserts SEEN → WATCHING.** T106's suite renders the **live** SEEN → WATCHING body, captured
2026-12-19 by an anvil `evm_revert`, in one AC1 case (`SEEN -> WATCHING (live)`). That case asserts:
- the fields are Status + Moved back;
- the status reads "Watching";
- the `<time>` is `reorgedAt` as sent;
- the path marks WATCHING (step 1) and nothing else.

It also appears in the "names no earlier state" case. Per "nothing asserts this vs HERE", T107 adds only what that
case does not already measure.

## 2 · Measured

| What | Result |
|---|---|
| SEEN → WATCHING, live (T106 00 §2) | API and `verification_records` both record SEEN → WATCHING. The body has `state` WATCHING, `reorgedAt` set, **`seenAt` kept**, `confirmedAt` null |
| **Re-payment after the reorg** (2026-12-19, two attempts) | **Not measured.** On both runs SEEN took more than 30 s (once more than 80 s) to appear, against 4 s in T106. The revert landed before the watcher saw the transfer, and only one ∅ → SEEN row was recorded. Out of T107's statement. Noted, not chased |

## 3 · What is specific to SEEN → WATCHING

- **`seenAt` is kept while the state is WATCHING.** The body says the payment WAS seen, yet the current state is
  before SEEN. The truthful view marks WATCHING and must not show SEEN, or any step after WATCHING, as reached. T106
  asserts the mark set; nothing asserts that **`seenAt` is not shown or used** to mark SEEN.
- **No `confirmedAt`.** The line must not depend on `confirmedAt` (CONFIRMING → SEEN has one, SEEN → WATCHING does not).
