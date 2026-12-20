<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T116 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Nothing stored" passes because no receipt rendered | the signature must be on screen first. The canary kills all three |
| The `caches` and `indexedDB` spies pass because the code reaches different globals | the stubs are asserted to be the globals, and rows 4 and 5 reach them through `globalThis` and are killed |
| The scan passes over nothing | it must have read `ReceiptScreen.tsx`'s real code, and its pattern must catch a synthetic violation. Rows 9 and 10 are killed only by it |
| The NetworkOnly cases pass because the predicate never sees the path | rows 11 and 12 make exactly those paths cacheable, and are killed |

## 2 · Totals

| | |
|---|---|
| Split | AC1 3, AC2 3, AC3 1, AC4 1 = **8**; no suite change |
| Rows | 13 rows, 1 BROKEN retired: **11/11 killed** |
| Per-case | **8/8** |
| Whole suite | **3742/3742** |
