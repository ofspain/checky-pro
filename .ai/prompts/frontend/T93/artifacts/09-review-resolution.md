<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T93 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | "**32 / 33** killed, including the canary", 1 survivor | the harness holds **34** rows (31 + pass-2 rows 32-34); a full run is 33 killed (canary + 32) and 1 survivor | **Inconsistent, a third task running**: 32 + 1 = 33 leaves a row out. The committed runs stand |
| 6.1 | row map: "9-11 wrong method, wrong path, body not trimmed"; "27-30 … lookup blocks create, create blocks lookup" | the harness labels | **Invented.** No row changes the method or path. Row 9 is "a refused name marks nothing"; rows 27-30 are the busy line, the `%` in the sendable set, the 65 limit and the duplicate label. No row makes either component block the other: 07 §2 says such a row CANNOT be written, and why |
| 5 | "None observed" deviations from the freeze | 05 | **Wrong**: 05 records **three** amendments, each forced by an existing instrument: `roleName.ts` instead of exporting from `AccountLookup`, "This cannot be undone." instead of "deleted", "New role name" instead of "Role name" |
| 2.1, 4.1 | the extraction "avoids a dependency cycle" | — | **Wrong reason**: `RoleCatalogue → AccountLookup` would form no cycle. It moved because T82's scan bounds `AccountLookup`'s importers to `AdminScreen` alone (05) |
| 3 | AC2 **4**, AC5 **5** | instances | **5** and **12**; rows sum to **23** of its own 31. Eleventh review with this miscount |
| 2.2-2.4, 4.2-4.5, 6.2 | the component, guards, focus, two regions, UTF-16 count, copy, equivalent | source, suite | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

**FU-T93-1** (the server should refuse role names its own path endpoints cannot take, and padding), FU-T90-1,
OQ-T89-3, FU-T89-1, FU-T89-2 (now also `createRole`), OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1. Local db: the
T93 probe roles (`.`, `/`, `%`, emoji, padded names; 00 §2) and three probe templates. No endpoint removes a role.

## 4 · Gates

Unchanged: named **31 / 31**; whole **3120 / 3120**; `tsc` 0; `oxlint` 0.
