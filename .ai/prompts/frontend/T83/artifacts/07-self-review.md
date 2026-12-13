<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T83 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T83 — adminDeleteAccount (R27) |
| **Harness** | 47th copy, machinery byte-identical to T82's; every anchor asserted unique before writing |
| **Runs** | `pass1` (rows 1-26); row 26 alone after a new case; row 27 alone twice (before and after strengthening a case) |

## 1 · Result

| | |
|---|---|
| Regressions | **24 / 24 killed, all own** (rows 2-15, 17-21, 23-27) |
| Predicted survivors | **TR-T83-16** (401 → failed): the session boundary signs the tab out and unmounts the screen first (as T82's 401 case). **TR-T83-22** (`confirmDelete`'s own in-flight check): the step closes on the first Confirm in the same discrete event, so a second Confirm cannot land; Delete's own busy check (row 21, killed) is the reachable guard |
| Canary | TR-T83-1 (Delete never offered): 19 failures |
| Per-case | **19 / 21** test instances by a non-canary row (counting `it.each` instances; corrected at Phase 9 from "18 / 20", which predates AC7b and row 27). The rest: "ADMIN gets one Delete" (canary only) and the `tasks.md` record |

## 2 · What the runs found

| Row | Finding | Change |
|---|---|---|
| **TR-T83-26** | Clearing the in-flight guard **after** the generation check passed every case: a delete superseded by a lookup would leave Delete **dead for the next account**, permanently | New case (AC7b): A held, lookup B, A settles, Delete on B opens and sends. Killed alone by that case only |
| **TR-T83-27** (pass 2, from the audit) | The COMPLIANCE case was killed by no row; giving COMPLIANCE the lookup **passed it**: Delete needs a shown result, and the case never looked anything up, so "no Delete" was true of every build | The case now asserts the lookup itself is absent (no field, no submit). Row 27 then killed by it, as `own` |

Row 18 (a lookup leaves the last delete state) was predicted to survive and did not: AC7's "no busy line after B" catches the stale `deleting`.

## 3 · Gates

Named **21 / 21**; whole **2855 / 2855**, 67 files; `tsc` 0; `oxlint` 0.
