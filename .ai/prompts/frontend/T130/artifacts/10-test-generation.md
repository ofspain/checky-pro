<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T130 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC3 fails for the owner check (T128), not the amount | the control lists the same owner's rows; rows 9-13 each show a bad row once its own check is loosened |
| The bad row is not what it claims | the case asserts the placeholder is gone. That line caught a real mistake: the first placeholder, `HERE`, is inside `ETHEREUM` |
| AC1 compares the scaler with itself | the shown forms are written out |
| AC2 watched nothing | every amount is asserted rendered under the watch, and row 5 changes no output yet fails it |
| AC4's file is empty or another | the whole text is compared; row 14 alters two amounts |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 1 + 2 + 12 + 1 + 1 = **17** |
| Rows | **13/13** and the canary (mine, and Kimi's independent run) |
| Per-case | **15/17**; the other two are controls |
| Whole suite | **3966/3966** |
