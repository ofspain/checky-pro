<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T119 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No count" passes on a missing entry | each case asserts the status words first, and the entry holds exactly the status label. Rows 2 and 6 kill them |
| "Exactly its digits" passes because the count is small | 1234567 would localise to "1,234,567". Row 7 kills it |
| "Announces nothing" passes because no refresh ran | the count must change from 2 to 3 first. Row 12 kills it |
| The unknown-token scan passes over an empty catalogue | it first finds the confirmations label. Row 13 kills it |
| The reader cases pass because the screen failed for another reason | each body differs from a passing live body only in `confirmations` |

## 2 · Totals

| | |
|---|---|
| Split | AC1 5, AC2 4, AC3 5, AC4 2, AC5 1 = **17**; no suite change |
| Rows | 14, of which **13/13** were killed |
| Per-case | **17/17** |
| Whole suite | **3759/3759** |
