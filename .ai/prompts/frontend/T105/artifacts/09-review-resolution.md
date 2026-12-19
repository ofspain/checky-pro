<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T105 · Phase 9 — Review Resolution

Kimi's Phase 8 review (a23b2f3a) recommends accepting. I checked its claims against the source.

| Kimi says | Measured | Verdict |
|---|---|---|
| Named 22/22, whole 3610/3610, `tsc` 0, `oxlint` 0 | the same at 65e4a025 | **right** |
| "up by 23 from 3587 … matching the new T105 suite" | the suite has **22**. The 23rd test is `it.each(PRIMITIVES)` gaining StepList's row (05 §4) | **misattributed** |
| Harness 22/22, no broken rows | right for the file as committed, with row 8 repaired. **Pass 1 had row 8 BROKEN** (07 §1), which the review does not mention | **right for the current file** |
| §3 manifest: AC3 6, AC4 6, and AC4 includes "a design-system primitive scan" | **AC3 9, AC4 3** (06 §1). The suite contains no primitive scan; that lives in the design suite | **invented** (thirteenth task running) |
| §2.3 "for HELD or unknown/non-forward states, renders only the status line" | an unknown state **fails the whole read** in `readPayments` and never reaches `PaymentEntry` (D1; rows 12 and 14 are killed by the six reader cases) | **wrong** |
| §2.5 "keys for all seven states" | 8 keys: six step names, plus `finalizedStatus` and `held` | **imprecise** |
| §4.2 row 21 "status label reused as step list label" | row 21 changes "Status" to "State" (`07-mutation-harness.py:99-101`), killed by the frozen-copy case | **misdescribed** |
| §6 no deviations | **right**: 05 §2 records none | **right** |
| Verdict: accept | — | **agreed** |

**No change.** The suite, the harness (23 rows, 22/22, per-case 22/22) and 3610/3610 stand.

Owner items, unchanged:
- **OQ-T105-1:** frozen as option (a), open to override.
- **OQ-T104-1**, **OQ-T104-2** and **OQ-T98-7**.

Backend: **FU-T105-1**.
