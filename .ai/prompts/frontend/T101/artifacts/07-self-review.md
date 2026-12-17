<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T101 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-fifth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T100's). Every anchor was asserted to match exactly once.

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 1-13 | baseline 0 / 3476; canary killed; **10 / 10 killable killed own**; 12 and 13 survived, **as predicted** |
| 2 (`…-pass2.txt`) | 1-19, all rerun | 1-13 as before; **14-19 killed own**; 0 disagreements |

**Totals:** 19 rows. 1 canary. **16 / 16 killable killed own.** 2 equivalent survivors, both predicted. None broken.

## 2 · The two equivalent survivors

- **Row 12 (no state gate):** `readPayments` allows a mark of only UNDERPAID, OVERPAID or null, and the mark must
  equal the invoice's state. So no other state can pass, and the gate is redundant. It stays because it says what the
  function is about, in one line.
- **Row 13 (kind read from the payment's mark):** the mark already equals the state, so either one decides the same.

## 3 · Per-case audit (canary excluded)

After pass 1, **16 / 27**. Most of the 11 untargeted cases were no-excess cases held by **two** checks at once: an
OPEN invoice beside an OVERPAID payment is refused by both the state gate and the mark rule. An OVERPAID payment above
an UNDERPAID invoice is refused by both the mark rule and the direction. A one-line fault removes one check and
leaves the other, so it cannot reach them. Rows 16 and 17 remove both together, row 15 lets a null mark through, and
rows 14, 18 and 19 aim at the rest.

**Now 26 / 27.** The one left is the `tasks.md` record.

## 4 · Gates

Named **27 / 27**; T100's suite unchanged at 89 / 89; whole **3476 / 3476**, 85 files; `tsc` 0; `oxlint` 0.
