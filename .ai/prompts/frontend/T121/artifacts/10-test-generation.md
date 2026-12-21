<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T121 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No warning" passes on a blank screen | each case asserts the status first, and that the entry opens with its fields. Rows 2 and 3 kill them |
| The address scan passes because the entry shows no address | it is a backstop; the body's own addresses are asserted to be real values first. The measurement is the verbatim pin (07 §2) |
| The look-alike case passes because the second entry never rendered | it asserts both entries first. Row 2 kills it |
| "First in the entry" passes because the entry is empty | it asserts the first element is the warning `p`. Rows 4 and 6 kill it |
| Two-payments passes on a screen-wide check | each entry is checked on its own. Row 10 kills it |

## 2 · Totals

| | |
|---|---|
| Split | AC1 4, AC2 4, AC3 7, AC4 1, AC5 2, AC6 1 = **19**; no suite change |
| Rows | 12, of which **11/11** were killed |
| Per-case | **19/19** |
| Whole suite | **3789/3789** |
