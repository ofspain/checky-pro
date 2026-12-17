<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T102 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-sixth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T101's). Every anchor was asserted to match exactly once.

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 1-15 | baseline 0 / 3496; canary killed; **14 / 14 killed own**; 0 broken |
| 2 (`…-pass2.txt`) | 1-18, all rerun | 1-15 as before; **16-18 killed own**; 0 disagreements |

**Totals:** 18 rows. 1 canary. **17 / 17 killable killed own.** No survivors, none predicted. None broken.

## 2 · Rows 9 and 10 measure only the scan

They put the clock into the list's render, but the list's reader keeps no `expiresAt` (`InvoicesScreen.tsx:47-56`),
so `Date.parse(undefined)` is `NaN`, every comparison is false, and the screen is unchanged. They are also type errors,
which vitest does not check. They are killed, correctly, only by the clock scan. **Rows 16 and 17** put the clock into
the list's **reader**, where the raw body still has `expiresAt`; row 16 was typechecked (`tsc` 0) before the run.
Both kill the list's clock cases.

## 3 · Row 7's breadth

Row 7 (the detail screen reads Expired once the clock passes `expiresAt`) fails 51 cases across the invoice suites,
because their fixtures carry December 2026 expiries that are past on the real clock. It typechecks; the breadth is
real, not a broken mutant.

## 4 · Per-case audit (canary excluded)

After pass 1, **17 / 20**: the list's OPEN-past-expiry case (only the scan reached rows 9-10), the key-leak case, and
the `tasks.md` record. **Now 19 / 20.** The one left is the `tasks.md` record.

## 5 · Gates

Named **20 / 20**; whole **3496 / 3496**, 86 files; `tsc` 0; `oxlint` 0.
