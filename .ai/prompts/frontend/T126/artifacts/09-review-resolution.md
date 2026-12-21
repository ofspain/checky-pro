<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T126 · Phase 9 — Review Resolution

Kimi's Phase 8 review (888aff22) recommends accepting. Checked against the source:

| Kimi says | Measured | Verdict |
|---|---|---|
| Named suites 10/18/25/35; whole 3892/3892; `tsc` 0; `oxlint` 0 | the same at 67b73cae | **right** |
| **Removed the stale TR-T126-6 row from `07-mutation-harness.py`** | `git show 888aff22`: one line, row 6 alone. After Phase 7 removed row 6's line from production, **the full harness could no longer run**: its anchor check would refuse on a zero-count anchor. **My slip, and Kimi's fix is right** | **accepted** |
| Harness 12/12 | **12 is right, and 07's "all 13 non-equivalent" was wrong.** Rows 2-5 and 7-14 are 12; the canary and equivalent row 6 make 14. Corrected here | **right**; 07 miscounted |
| "all notification + invoice suites: 108 files, 3892" | that is the **whole suite**. The two folders are **615** (605 + 10) | **mislabelled**, the fifth task running |
| AC split 1/4/1/1/2/1 = 10 | 06 | **right** |
| "No deviations observed" | **One is recorded**: frozen D2 (`onOpen` clears `afterRenewal`) was **removed** as an equivalent mutant (07 §2, and the code comment) | **wrong** |
| Accept | — | **agreed** |

**No change beyond Kimi's harness fix.**
