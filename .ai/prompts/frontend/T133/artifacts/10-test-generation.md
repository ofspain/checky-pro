<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T133 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A refusal passes because the form never submitted | the amount is the one field marked; row 8, which refuses the decimals instead, fails these cases |
| A refusal passes because the decimals were wrong | the controls send `1200` at 0 and `25` at 1 through the same driver |
| AC1 passes on a value with no zeros to lose | every amount ends in zeros; rows 5 and 12 fail them |
| `.5` measures the pattern | moved to 1 decimal, where only the pattern refuses it; row 10 fails it |
| The direct cases repeat T104's | T104 has no zeros typed past the decimals; row 2 fails only this suite |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 3 + 18 + 1 = **22** |
| Rows | **12/12** and the canary (mine, and Kimi's independent run) |
| Per-case | **22/22** |
| Whole suite | **4041/4041** |
