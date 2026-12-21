<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T124 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A fixture that throws, turning a mutant into a hang that scores as survived | **Found in Phase 7 and fixed**: the queue falls back to an open stream. Row 20 is killed by 12 cases |
| "Not before the delay" passes because nothing ever reopens | each step then asserts the reopen **at** the delay. Rows 1 and 17 kill it |
| "Does not clear while the reopen is in flight" passes because the reopen never went out | it first asserts the second open, then lands it and asserts that the line clears. Row 22 kills it |
| "No reopen after leaving" passes because the screen was never backing off | it first asserts the reconnecting line. Row 15 kills it |
| "Never retries after a 401" passes because no time passed | it advances 120 s. Row 14 kills it |
| "Leaving aborts" passes on a missing signal | it first asserts the signal is not aborted. Row 25 kills it |
| The token-anew case passes because only one open was made | it first asserts the second open exists. Row 21 kills it |

## 2 · Totals

| | |
|---|---|
| Split | AC1 10, AC2 3, AC3 4, AC4 3, AC5 2, AC6 2, AC7 1 = **25** |
| Rows | 25, of which **24/24** were killed in pass 2 |
| Per-case | **25/25** |
| Whole suite | **3864/3864** |
