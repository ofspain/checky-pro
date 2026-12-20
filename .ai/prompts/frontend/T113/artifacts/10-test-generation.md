<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T113 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The extraction returns an empty phrase, and "" equals "" | `only()` requires exactly one match, and the agreement case requires "receipt pending". Changing the `agents.md` phrase by hand failed the case |
| The render case passes on a missing entry | the Status `dt` count must be exactly 1, and a missing entry throws. The canary kills it |
| Sentence case passes on an all-lower catalogue | row 3 kills it |
| A second Status field goes unseen | row 5 kills it |

## 2 · Totals

| | |
|---|---|
| Split | AC1 2, AC2 1, AC3 1 = **4**; no suite change |
| Rows | 5, of which **4/4 own** were killed, plus 2 by hand |
| Per-case | **4/4** |
| Whole suite | **3682/3682** |
