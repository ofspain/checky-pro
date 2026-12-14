<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T95 · Phase 10 — Test Generation

## 1 · Vacuity hunted

Phase 7 already found and fixed three things that were never measured (07 §2). Hunted again over the final suite:

| Suspicion | Verdict |
|---|---|
| The order case passes because the list arrives ordered | its input is `b, USER, ADMIN, a, B`; the boxes are pinned to `ADMIN, B, USER, a, b` |
| "Body sorted" passes because the roles were checked in order | they are checked `USER, ADMIN` and sent `ADMIN, USER`; row 3 |
| "Everything kept" passes on a component that re-rendered empty | it reads the field values and the checked labels; row 33 kills six such cases |
| The 404 re-read is counted as the arrival read | it asserts **2** reads, and that the boxes CHANGED to the second answer |
| The template region is the role catalogue's | `templateRegion` asserts exactly three regions and takes the third; the independence case asserts the line is NOT in the second |
| Kimi 4.5's reverse direction (a template in flight blocking a role create) | not added: the role catalogue's guard is `RoleCatalogue`'s own `inFlight` ref, which T93's harness measured; the two refs share nothing a mutant here could join without a new module-scope variable, and FU-T39-1's scan refuses those |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 43: 1 canary, 40 killable, 2 equivalent (4, 19) |
| Result | **40 / 40 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **38 / 41** (markup: unreachable through the primitives; the 401 case: the boundary's; the `tasks.md` record) |
| Named / whole | **41 / 41**; **3189 / 3189** |
