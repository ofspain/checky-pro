<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T105 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A payments absence passes because the invoice never rendered | `detail()` asserts the invoice's `main > dl` first. Every reader-failure case also asserts the invoice reference is still shown |
| "Exactly one step marked" passes over an empty list | the marked set must EQUAL `[[index, 'step', 'font-semibold']]`, and the step texts must equal all six names. Rows 6 and 7 (no mark, no weight) kill AC1 |
| "Nothing else marked" passes because the selector misses a mark | the ATTESTED case requires the other five items to carry **no attributes at all**. Row 4 (option c) kills it |
| "No pending" for HELD passes because nothing rendered | the HELD case asserts the "On hold" status first. Row 11 kills it |
| A failed read passes because the list was never going to render | each bad item sits beside a good ATTESTED payment, which renders when the bad item is removed (AC1's ATTESTED case). Rows 12 and 13 kill the reader cases |
| Order passes because both payments read the same | the two payments are SEEN and ATTESTED, with different current steps. Rows 16 and 17 kill it |
| The copy cases read the catalogue | the step names and frozen-copy cases pin the words. Rows 21 and 22 kill them |

## 2 · Split, measured

**AC1 7, AC2 3, AC3 9, AC4 3 = 22.** No suite change.

## 3 · Totals

| | |
|---|---|
| Rows | 23: 1 canary, 22 killable |
| Result | **22/22 killed own**; 0 survivors; row 8 was broken in pass 1, repaired, and measured alone |
| Per-case | **22/22** (the `tasks.md` record measured by hand) |
| Named / whole | **22/22**; **3610/3610** |
