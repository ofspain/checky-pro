<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T120 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A word scan over fused text | **Found in Phase 7 and fixed**: the text nodes are now joined apart. Row 6 now kills all four AC2 cases |
| A sentinel that dies before the scan | **Found in Phase 7 and fixed**: the sentinel is the key alone |
| "Only number is the count" passes because dates were matched away by string | `<time>` elements are removed structurally. Row 5 (a second number) kills it |
| The contract case passes over an empty key list | it first finds `paymentUuid`. Rows 9 and 10 kill it |
| The Tron case duplicates SEEN | only it is reached by row 4 |

## 2 · Totals

| | |
|---|---|
| Split | AC1 4, AC2 4, AC3 1, AC4 1, AC5 1 = **11**; no suite change |
| Rows | 10, of which **9/9** were killed, both passes |
| Per-case | **11/11** |
| Whole suite | **3770/3770** |
