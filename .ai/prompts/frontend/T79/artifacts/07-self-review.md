<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-Review). -->

# frontend · T79 · Phase 7 — Self-Review

## 1 · Mutation result

| | |
|---|---|
| Record run | `07-mutation-run-pass1.txt`: baseline 0 of **2772**; **17 / 18** killed, all own; canary killed; 0 broken |
| Pass 2 rows, each alone | `07-mutation-run-row19.txt`, `-row20.txt`: both **KILLED/own** |
| Total | **19 / 19** regressions killed, canary live |

## 2 · Pass 1 → pass 2

| Finding | Fix |
|---|---|
| **TR-T79-19 SURVIVED**: Confirm leaving the confirmation open. Every case checked focus after Confirm, none checked that the step closed | AC6's case now asserts the message is gone after Confirm (and that it was there before) |
| **Per-case audit:** the AC7 catalogue case was killed by no row | TR-T79-20: a word chosen by a template-literal key. **Its label says "invisible to every catalogue scan"; that is wrong**: T74's widened scan also failed (`07-mutation-run-row20.txt`). Both killed it |

## 3 · Rows worth naming

| Row | What it proves |
|---|---|
| **TR-T79-2** | Revoke revoking at once (no step at all) is caught by 9 cases |
| TR-T79-3 | Revoke sending *any* request (a reload): caught only by "sends no request of any kind", which records every fetch |
| **TR-T79-10** | Focus on Confirm (Enter twice revokes): caught |
| **TR-T79-16** | **Kimi's Phase 3 guard, in effect**: any in-flight key blocking every other key. Caught by the per-key case |
| TR-T79-17 / -18 | No guard; a guard never cleared. Both caught by the same case, by different assertions |

## 4 · Per-case audit (canary excluded)

All 13 cases are hit by a non-canary row except **the tasks.md citation** (record case, spec text). Narrow ones:
"two different Revoke texts" → TR-T79-7 only; "Cancel described by the message" → TR-T79-12 is its only targeted
row; "sends no request of any kind" → TR-T79-2, -3. TR-T79-7 also kills several cases **through the driver**
(`revokeOf()` finds buttons by their filled text), which says nothing about those cases' own criteria.

## 5 · Limits, recorded

- A Confirm on a key already in flight does nothing visible (no busy state): T80's.
- After Confirm the key still reads active with its Revoke, until T80's refresh.
- Keyboard operation is asserted through native buttons driven by `focus()` + `click()`, not key events.

## 6 · Gates

`tsc` 0, `oxlint` 0, **2772 / 2772** (whole-suite output saved). No production change since Phase 6.
