<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T57 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/06-implementation.md` |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this artifact |

**Why this task needs the harness more than most.** Every criterion is **vacuously true** on the code as it
stands — phase 0 measured every forbidden needle at zero hits. So no case here can ever have failed while
its claim was false, and "the criterion is held" means *exactly* "a mutant that breaks it dies" and
nothing else. T40 established that a criterion can be vacuously true and that being so is the task;
T55's `D-T55-2` restated it.

---

## 1 · The first run REFUSED, and that was the guard working

Baseline came back **3 failed of 2176** — 89 tests short of the suite's 2265, so whole files had not
loaded. The harness reverted and stopped rather than measure kills against a floor it could not trust.

Re-measured with nothing else running, the offender fails **2 of 2265**:
`loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` — **FU-T42-1**, load-sensitive, diagnosed
in T44.

It is excused by name, and **why that is safe here is specific rather than general**: the machinery gates
on failing *files* but excludes baseline-failing *cases by name* from every attribution, so the two flaky
cases cannot be credited to any mutant while the rest of that file can still register kills. It is also
**not the end-to-end build gate** — the one file T173 found must never be excused, because excusing it hid
a real kill in the only gate that builds for real.

## 2 · TR106's first version measured nothing of this task's

It added `params: { query: … }` to the existing POST. **`openapi-fetch` drops query params a path does not
declare**, so the password never reached the URL, AC7 never fired, and the row scored `KILLED/inherited`
off T55's suite and the census.

A kill outside this task's files is not evidence for a claim inside them. **The `inherited` attribution is
what exposed it; a plain kill count would have called the row covered** — T36's lesson, and the fourth
time in this project that a kill count and the named failures disagreed.

Re-aimed, the password goes into the **path**, which the client passes through literally.

## 3 · TR109/TR110 are one measurement in two halves

`TR109` plants a forbidden needle **in a comment** and is **declared a survivor before it runs**. That is
a different kind of prediction from the one T55 got wrong: TR86 predicted the *suite's reach* and was
wrong because it confused the generated client with the catalogue. TR109 predicts a **property of the
instrument** — the scan strips comments, so a needle in prose is not a violation. This matters because
`AppShell.tsx` really does say `innerHTML` in a comment, so without stripping the suite would have failed
on prose and been "fixed" by excusing a file containing no violation.

`TR110` plants the same needle in **code** in the same file and must kill. Alone, each row is satisfiable
by a scan that is wrong in the other direction.

## 4 · The coverage audit is what this phase actually bought

The first complete run looked **clean** — 10/11 killed, no disagreements, nothing broken — and it was
hiding two unmeasured criteria.

AC7 claims the password reaches no request URL in **three** flows. TR106 mutates only
`ChangePasswordScreen`, so the **registration and reset arms died to the canary alone**. The canary breaks
the recorder, so it kills every behavioural case whatever the screens do.

> **A canary kill is not a measurement** — T55's lesson, landing on the task that learned it. The question
> is whether a **targeted** row kills a case, never whether any row does.

`TR112` and `TR113` plant the same percent-encoded path append in `RegisterScreen` and
`PasswordResetScreen`.

After them, **14 of 15 cases have at least one targeted kill**, up from 12.

**The one canary-only case is correct by design, not a gap.** It is
`CONTROL: the recorder sees a request to a third party, so the checks above can fail`, and its entire job
is to fail if the recorder is inert. The canary *is* "the recorder is inert", so the canary is this case's
targeted mutant. Stating that is the difference between a hole and a case whose instrument happens to be
the canary.

## 5 · Result

```
baseline whole suite: 0 failed of 2265, exit 0
regressions:   12/13 killed
canaries:      ['TR114'] - none survived
survivors:     ['TR109']  (declared before the run)
broken:        none
disagreements: none
```

| Row | | Outcome |
|---|---|---|
| TR100 | a second `subtle.digest` caller | killed — AC1 upper bound |
| TR101 | `pkce.ts` stops calling it | killed — AC1 **lower** bound |
| TR102 | the algorithm becomes SHA-1 | killed — AC2 |
| TR103 | the `isValidCodeVerifier` guard goes | killed — AC3 |
| TR104 | a range lookup via `sendBeacon` | killed — AC5 + AC6 |
| TR105 | the same via `new Image().src` | killed — the channel the lint ban *cannot* cover |
| TR106 | password in the change-password **path** | killed — AC7 arm 1 |
| TR107 | the cited case renamed | killed — AC8 |
| TR108 | the path extraction returns empty | killed — AC6 lower bound |
| TR109 | a needle in a **comment** | **survived, as declared** |
| TR110 | the same needle in **code** | killed — TR109's other half |
| TR112 | password in the **registration** path | killed — AC7 arm 2 |
| TR113 | password in the **reset** path | killed — AC7 arm 3 |
| TR114 | canary: the recorder records nothing | killed 7 cases |

**The baseline came back clean this run**, so the FU-T42-1 excusal recorded in §1 was never exercised. It
stays, because the floor it records is real and the next run may need it — but this run's numbers owe it
nothing, which is the stronger position to be in.

**§4's residual-hazard check passed:** no row's kill list lies only inside the excused file, so no kill in
this table could be a flake misread as a measurement.

## 6 · What the harness changed about the task

Three of the thirteen rows exist because running the harness contradicted something written down before
it:

1. **TR106 was re-aimed** — its first version measured nothing of this task's (§2).
2. **TR112 and TR113 did not exist** until the coverage audit found AC7 two-thirds unmeasured behind a
   clean-looking 10/11 (§4).

The freeze predicted TR100–TR108 and a canary. **Nine of those predictions held exactly**; the
corrections were all in the direction of rows the freeze had not thought to ask for.

**Phase 7 complete.** No production code changed; the tree is clean and the harness reverted every mutant.
