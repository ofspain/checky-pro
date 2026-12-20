<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T114 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Fields shown" passes on any order | the values are compared with the live body's own key order. Row 4 kills it |
| A failure case passes on a blank screen | each one asserts its status line exactly, as well as no fields. Rows 9, 11, 16 and 19 kill them |
| "Another merchant's reads the same" passes because both are blank | the region must say "not found" (row 9), and then the whole text must match |
| "No request" for a malformed id passes over an empty mock | the same helper records the receipt request in AC1, and row 10 kills it |
| The link case passes on a link elsewhere | it requires exactly one receipt link, inside the attested entry. Rows 2 and 3 kill it |
| The no-timer case passes because the spy is late | the spy is installed before render. Row 17 kills it |
| The role gate passes because the route never rendered | the location must be `/app/home`. Row 18 kills it |

## 2 · Totals

| | |
|---|---|
| Split | AC1 3, AC2 2, AC3 7, AC4 21, AC5 1, AC6 1 = **35**; no suite change |
| Rows | 36 rows, 1 retired as equivalent: **34/34 killed** |
| Per-case | **35/35** |
| Whole suite | **3717/3717** |
