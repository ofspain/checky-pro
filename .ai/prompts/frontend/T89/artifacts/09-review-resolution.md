<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T89 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 2.1 | `assignRole` was added to `ACTION_ORDER` | `AccountLookup.tsx:50`: `['activate','reinstate','unlock','suspend','delete']` | **Wrong.** It is deliberately **not** in the button row (D1): it renders under it, with its own field |
| 2.1 | re-read "on a 204 (or any **non-401** failure)" | `AccountLookup.tsx:305`: `succeeded \|\| failed` | **Wrong.** 404, 409 and 403 re-read **nothing**, and the AC4 case asserts one roles read for each. Only 204 and the answers that cannot say (500, transport) re-read |
| 5 | "None observed" deviations | 05 §3 | **Wrong.** 05 §3 records one wording deviation (409 says "an authenticator app", not D5's "two-step sign-in") and two choices beyond the freeze (re-read on failed; the account kept) |
| 6.2 | row 37 is "a 401 **roles** read" | row 37's anchor is in `settle`, the assign POST's | **Misdescribed.** It is the assign POST's 401. T88's row 18 was the roles read's |
| 2.4 | the fallout outside the suite | 06 §2 | **Incomplete**: omits the two MFA-copy scans, T28's gate count, the T56 pin and the key set |
| 3 | AC1 **3**, AC5 **4** | instances | **6** and **12**; rows sum to **24** of its own 35. Seventh review with this miscount |
| 4.1-4.5, 6.3 | generation per read; refusals; snapshot; idempotent copy; shared guard; 39 / 40 | suite, harness | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

OQ-T89-3 (backend should refuse roles on DELETED), FU-T89-1 (unknown account → 500), FU-T89-2 (contract lists only
204), OQ-T85-4 (401), OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1.

## 4 · Gates

Unchanged: named **35 / 35**; whole **3005 / 3005**; `tsc` 0; `oxlint` 0.
