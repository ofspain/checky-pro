<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T85 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, one cleanup |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 5 | `AdminScreen.tsx`'s comment says COMPLIANCE "sees only the shell" | `AdminScreen.tsx:11-12` | **Correct. Fixed** (§2) |
| 5 | "`LOOKUP_STATUS` in `AccountLookup.tsx` still named for lookup only" | grep over `features/admin` | **Does not exist.** No such identifier anywhere |
| 5 | Both rows are "self-review items" | `07-self-review.md` | **Neither is in 07.** Kimi attributes its own findings to my review |
| 3 | 23 tests; AC1 **6** | per-AC rows 6/2/4/5/1/2 | **Rows sum to 20**, not 23. AC1 is **9** instances (1 + 2 + 3 + 2 + 1). Third task running with this error (T84 Ph11: 19 of 22) |
| 1, 6 | 31 / 32 killed, 1 predicted survivor, **0 disagreements** | 33 rows: 1 canary, 31, 1 survivor | **Consistent** with the harness *as now committed* (T84's stray rows removed). No run output committed, so unverified |
| 2.5 | T56 pin: two modules, three paths and one path | the test | **Correct** |
| 4.5 | "`inFlight` in both `submit()` and `confirm()`, so a late reply cannot overwrite a newer state" | source | **Half right.** The check stops anything new from starting while a request is in flight; nothing newer exists to overwrite. Wording only |

## 2 · Resolution

| Change | Effect |
|---|---|
| `AdminScreen.tsx` header comment: ADMIN gets the lookup and its actions; COMPLIANCE the ID-only form; both roles get ADMIN's | Comment only; no test pins the wording (grep) |

Gates after: named **23 / 23**; whole **2900 / 2900**; `tsc` 0; `oxlint` 0.

## 3 · For the owner (Human Approval)

OQ-T85-3 (COMPLIANCE can probe IDs for existence; server's), OQ-T85-4 (no case drives a 401 on the admin
surfaces), OQ-T83-4 (backend: deleted accounts' tokens), OQ-T82-1 (email shown).
