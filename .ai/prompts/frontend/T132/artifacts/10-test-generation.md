<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T132 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The scan parses nothing, or another file | each file's case asserts no parse errors, and rows 2-8, 10, 12-14 each fail their own file's case |
| The lists are only what the parser found, copied | each entry says what it works on; none is an amount |
| The watch is blind to the path's amounts | its sentinel; and rows 2-4 and 12-14 fail it, at 12 digits and at 20 |
| The watch passes because the screen failed | each case asserts its amounts shown, or the created invoice's base units, before the watch |
| The importer check matches nothing | row 11 adds an importer and fails it |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 7 + 9 + 1 = **17** |
| Rows | **13/13** and the canary (mine, and Kimi's independent run) |
| Per-case | **15/17**; the two sentinels are controls |
| Whole suite | **4019/4019** |
