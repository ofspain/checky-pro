<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T107 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T107): a payment moved back from Seen to Watching stands at Watching, its old seen time claiming nothing (R32, L8)
```

## Commit message

```
Tests only. T106's payment view already renders the reversal; this pins
what is specific to it on the live body: the payment keeps seenAt while
standing before SEEN, and that time is never shown and never marks SEEN;
the moved-back line rests on reorgedAt alone.
```

## Files

`features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` (new, 5). No production change.

## Verification

- `tsc` 0, and `oxlint` 0.
- Whole suite: **3628/3628**.
- Harness: 5 rows, 4/4 killed.
- Per-case coverage: **5/5**.

## Carried

Owner items OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2, OQ-T98-7; backend FU-T105-1.
