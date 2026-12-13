<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T87 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 2.4 | "T85 **and** T86 COMPLIANCE-matrix cases updated" | `git log` on T85's suite | **Wrong.** No T87 commit touches it (last change `1af3d793`, T86). Only T86's list changed (D5; 06 §2). Kimi repeats its own Phase 3 error, which the freeze corrected |
| 4.5 | "State words are absent from all unlock keys … never the account's state" | catalogue; T28 rows | **Half true.** Key **names** carry none. Five **values** carry "lockout" or "unlocked" and each needed a `PERMITTED_STATE_COPY` row (D4), plus `lockout` in the catalogue's source-display row. They name the operation, not a reported state; "absent" is false |
| 3 | 22 tests; AC1 **3**, AC3 **3** | instances | **6** and **4**; rows sum to **18** of its own 22. Fifth review with this miscount |
| 5.3, 5.4 | 18 / 21, row 17 equivalent, 18 and 19 predicted | harness as committed | **Consistent**; no run output committed |
| 4.1-4.4 | copy held by its own case; non-ACTIVE 200; identical line for both bodies; three-way busy | suite | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

OQ-T85-4 (401 uncased), OQ-T87-3 (unlock 409 line kept though unreachable), OQ-T85-3, OQ-T83-4, OQ-T82-1.

## 4 · Gates

Unchanged: named **22 / 22**; whole **2946 / 2946**; `tsc` 0; `oxlint` 0.
