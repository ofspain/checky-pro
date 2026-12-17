<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T101 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The no-excess cases pass because nothing rendered | each asserts the State and the Amount first, and the absence is read from the same field list |
| `not.toContain` "Over by" over an empty label set | the AC1 cases show the same list holds Paid and Over by when it should; rows 2, 3, 5 and 10 kill them there |
| "Never both" passes because neither is shown | AC4's first case asserts Short by on the underpaid pair and Over by on the overpaid one before each absence |
| A no-excess case held by two checks at once | the pass-1 gap (07 §3): row 16 (no state gate, no mark rule) kills the OPEN/PAID/EXPIRED/HELD cases; row 17 (no mark rule, kind from the mark) kills the UNDERPAID-beside-overpaid case and AC4's mismatch case |
| The exact cases pass with a float | values above `2^53` and at `2^256 − 1`, recomputed in Python `Decimal` (05 §3). No T101 row makes the subtraction a float: `baseUnitDifference` is T100's, unchanged, and T100's rows 4 and 23 hold it. Here the canary (raw base units) and row 2 (wrong way round) kill the exact cases |
| The failed-payments case passes because the invoice failed too | it asserts the invoice stands and the shared payments line; row 18 kills it |
| T100's suite is silently weakened | not edited (09 §1); 89 / 89. It also fails under rows 1, 4-10 and 14-18, so the shared path is held from both suites |

**No suite change.** The case split is **AC1 8, AC2 15, AC4 2, AC5 2**; AC3 is T100's suite.

## 2 · Totals

| | |
|---|---|
| Rows | 19: 1 canary, 16 killable, 2 equivalent (12, 13) |
| Result | **16 / 16 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **26 / 27** (the `tasks.md` record) |
| Named / whole | **27 / 27**; T100 **89 / 89**; **3476 / 3476** |
