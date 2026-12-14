<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T95 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | "**40 / 42** killed, including the canary" | the harness holds **43** rows; the runs give canary + 40 killed, 2 equivalent | **One short, a fifth task running**; 40 + 2 = 42 leaves the canary out |
| 5 | "None observed" deviations | 05 §Deviations | **Wrong**: 05 records two older suites' assertions **edited**: createRole's region count 2 → 3, and the suspend suite's ADMIN text inputs 3 → 5 |
| 2.4 | "text-input counts updated where checkboxes affected them" | the suspend suite counts `input[type="text"]` | **Wrong cause**: checkboxes are not text inputs, and that suite answers the role read `[]`, so it renders no box. The +2 are the two template text FIELDS |
| 4.5 | independence "verified in both directions" | the suite's line 433 | **Wrong**: one direction only. A role create in flight does not block a template create; the reverse is not asserted (each section's `inFlight` is its own ref, and T93's guard was measured in T93) |
| 6.1 | the row map ("TR-T95-2 … COMPLIANCE gets catalogue", "-20 … name check skipped", "-9 … 201 not success", …) | the harness's labels | **Invented**: row 2 is "a failed role list reads as an empty one", row 9 "the description is not trimmed", row 20 "a 202 reads as created", and COMPLIANCE is row 38. The groupings do not match the rows they cite |
| 3 | AC4 **7**, AC5 **7** | instances | **10** and **15**; its rows sum to **30** of its own 41. Thirteenth review with this miscount |
| 2.1-2.3, 4.1-4.4, 4.6, 6.2 | the component, the prop contract, the snapshot filter, the regions, the 404 handling, the states, the two equivalents | source, harness | **Correct** |

## 2 · Resolution

No change. 4.5's missing direction is a test, not a defect: considered in Phase 10.

## 3 · For the owner (Human Approval)

FU-T93-1 (now covering templates), FU-T90-1, OQ-T89-3, FU-T89-1, FU-T89-2 (now including `POST /admin/role-templates`),
OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1. Local db: T95's probe templates cannot be removed (no endpoint).

## 4 · Gates

Unchanged: named **41 / 41**; whole **3189 / 3189**; `tsc` 0; `oxlint` 0.
