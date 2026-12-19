<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T103 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-seventh copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T102's). Every anchor was asserted to match exactly once, applied in sequence for the two-edit rows
(10, 13).

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 1-11 | baseline 0 / 3513; canary killed; **10 / 10 killed own**; 0 broken |
| 2 (`…-pass2.txt`) | 1-13, all rerun | 1-11 as before; **12-13 killed own**; 0 disagreements |

**Totals:** 13 rows. 1 canary. **12 / 12 killable killed own.** No survivors, none predicted. None broken.

## 2 · The shared check reaches both screens

Row 3 (the trim clause dropped from `isInvoiceId`) fails cases in **both** this suite and T100's
(`underpaymentDiscrepancyShown`): a padded id gets a list link, and the detail screen sends reads for it. One fault in
the one function breaks both screens, as 03 §2.2 asked.

## 3 · Row 13 is caught only by the scan, by design

A copy of the check inside the detail screen behaves identically, so no rendered case can see it; the scan that both
screens import `isInvoiceId` and neither names `isValidUuid` is what keeps the two from drifting later.

## 4 · Per-case audit (canary excluded)

After pass 1, **14 / 17**: the native-anchor case, the shared-check scan, and the `tasks.md` record. Row 12 (a
hand-made `<a tabIndex={-1}>`) and row 13 aim at the first two. **Now 16 / 17.** The one left is the `tasks.md` record.

## 5 · Gates

Named **17 / 17**; whole **3513 / 3513**, 87 files; `tsc` 0; `oxlint` 0.
