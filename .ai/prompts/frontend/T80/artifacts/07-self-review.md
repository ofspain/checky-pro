<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-Review). -->

# frontend · T80 · Phase 7 — Self-Review

## 1 · Mutation result

| | |
|---|---|
| Record run | `07-mutation-run-pass1.txt`: baseline 0 of **2783**; **14 / 15** killed, all own; canary killed; 0 broken |
| Pass 2 rows, each alone | `07-mutation-run-row4.txt`, `-row17.txt`: both **KILLED/own** |
| Total | **16 / 16** regressions killed, canary live |

## 2 · Pass 1 → pass 2

| Finding | Fix |
|---|---|
| **TR-T80-4 SURVIVED**: a 401 reported as a revoke failure. The boundary signs the tab out, which unmounts the screen before any line can render, so no text assertion can see it | The trace it does leave is the **refresh** a failure triggers. AC5 now asserts **no `GET` after the `DELETE`**; it kills -4 alone |
| **Per-case audit:** AC1's case was killed by no row | TR-T80-17 (the `DELETE` sent for the first listed key): killed by AC1 here and by T79's suite |

## 3 · Rows worth naming

| Row | What it proves |
|---|---|
| **TR-T80-10** | **My Phase 2 brief's own design** (refresh only after a 204), overturned at the freeze: killed by AC3 and AC4's "one refresh" |
| TR-T80-2, -3 | A failure or a 404 reported as success |
| TR-T80-12 to -14 | Busy not shown, busy not enforced, busy never cleared: one case each |
| TR-T80-15, -16 | No focus to the line; a stale line surviving a new step |

## 4 · Per-case audit (canary excluded)

All 11 cases are hit by a non-canary row except the tasks.md record case. The AC8 catalogue case is hit by
TR-T80-8 only.

## 5 · Limits, recorded

- A 401's only observable trace in this screen is the absence of a refresh; the sign-out itself is the boundary's,
  proven in its own suites.
- AC5 depends on renewal failing quickly in jsdom (measured by a probe before the case was written).
- The line may be read twice (announcement, then focus); accepted at the freeze.

## 6 · Gates

`tsc` 0, `oxlint` 0, **2783 / 2783**. No production change since Phase 6.
