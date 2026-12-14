<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T94 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | "**26 / 27** killed, including the canary", 1 survivor | the harness holds **28** rows (26 + pass-4 rows 27, 28); a full run is 27 killed and 1 survivor | **Inconsistent, a fourth task running**: 26 + 1 = 27 leaves a row out |
| 2.5 | "T93's arrival test updated to expect the catalogue GET" | `git log -p` on T93's suite since `b15cc5de` | **Wrong**: no assertion in T93's suite, or in any of the **seven** older suites, was edited. Each routes `GET /admin/roles` apart from `mockFetch` (05 §"Fallout"); 2.5 omits all seven |
| 5 | "None observed" deviations | 05 | **Wrong, as in T93**: 05 records one, the list label "**All roles**" instead of the frozen "Roles", because "Roles" is the shown account's row on the same screen |
| 2.1 | "JavaScript default `sort()`" | `readRoles` | Imprecise: an explicit `<`/`>` comparator. It gives the same code-unit order as the default for strings, so it is not wrong in effect |
| 3 | AC3 **8**, AC4 **4** | instances | **10** (loading, eight failures, 401) and **8** (201, five outcomes, stays, stale); rows sum to **22** of its own 28. Twelfth review with this miscount |
| 2.1-2.4, 4.1-4.5, 6.1, 6.2 | validation, re-read policy, padded names, the 401 design, the three disagreements and their fixes | source, harness | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

FU-T93-1, FU-T90-1, OQ-T89-3, FU-T89-1, FU-T89-2, OQ-T85-4 (the role list now has a 401 case; the rest do not),
OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1. Local db: T93's probe roles appear in the list; no endpoint removes a role.

## 4 · Gates

Unchanged: named **28 / 28**; whole **3148 / 3148**; `tsc` 0; `oxlint` 0.
