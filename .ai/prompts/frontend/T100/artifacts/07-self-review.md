<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T100 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-fourth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T99's). Every anchor was asserted to match exactly once before each pass.

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 1-24 | baseline 0 / 3449; canary killed; **22 / 22 killed own**; row 24 survived, **as predicted** |
| 2 (`…-pass2.txt`) | 1-39, all rerun | rows 1-23 as before; 25-34, 36-38 **killed own**; 39 survived **as predicted**; **35 survived, unpredicted** (§2) |
| 3 (`…-pass3-row40.txt`) | 40 | **killed own** |

**Totals:** 40 rows. 1 canary. **36 / 36 killable killed own.** 3 equivalent survivors: 24 and 39 predicted, 35
classified after measuring. None broken.

## 2 · The unpredicted survivor, row 35, is equivalent

Row 35 cut `readInvoice`'s guard to the null check alone. Nothing failed, because the guard's `typeof … 'object'` and
`Array.isArray` clauses duplicate the field checks after it. A JSON list or string has no named fields, so its
`chain` is `undefined` and the next line refuses it. The guard stays as T98's reader idiom and as defence in depth.
**Row 40** removes the whole guard: a `null` body is then destructured, the read rejects, and the screen never leaves
loading. The `null` case kills it, so the one clause doing work alone is measured.

## 3 · Rows 24 and 39: a 401 scored as a failure

Each read returns early on a 401. Removing that early return changes nothing anyone can see, because the session
boundary has already replaced the screen with sign-in. This is the known absence after a 401 (memory: non-ok bodies
and 401 absences).

## 4 · Per-case audit (canary excluded)

After pass 1, **57 / 89**. The 32 untargeted cases were mostly the invoice reader's refusals, the reference's None,
markup, two no-shortfall cases, the L6 scan and the key-leak case. Pass 2 aimed rows 25-38 at them, and pass 3 aimed
row 40 at the `null` case.

**Now 85 / 89.** The four left, each for a measured reason:
- **A list, and a string, as the invoice body:** they are double-defended (§2); no single production line lets them through.
- **401 on the invoice:** rows 24 and 39 are equivalent (§3). The case documents where the screen goes.
- **The `tasks.md` record.**

## 5 · Gates

Named **89 / 89**; whole **3449 / 3449**, 84 files; `tsc` 0; `oxlint` 0.
