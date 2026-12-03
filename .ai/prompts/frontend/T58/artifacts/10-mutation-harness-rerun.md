<!-- MODEL: Claude Opus 5 — Phase 10 (Mutation Harness Re-run). -->

# frontend · T58 · Phase 10 — Mutation Harness Re-run

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Consumes** | `artifacts/09-review-response.md` |
| **Produces** | `artifacts/10-mutation-harness.py`, `artifacts/10-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2314, exit 0
regressions:   18/18 killed
canaries:      ['TR-T58-11'] - none survived, and it now kills 8 cases (was 5)
survivors:     none
broken:        none
disagreements: none
```

**Coverage: 23 of 23 targeted.** Nothing canary-only, nothing excused.

---

## 1 · Every row kept its outcome

TR-T58-1 through TR-T58-19 all killed `own` again. Phase 9's change was to a test instrument, not to
production, and it disturbed nothing.

## 2 · The canary's reach is the number that moved

| | Phase 7 | Phase 10 |
|---|---|---|
| cases the canary kills | 5 | **8** |

The three new ones are AC1's equivalences on all three surfaces. That is the whole content of Phase 9: AC1
asserted five outcomes were *identical* without asserting any of them had *happened*, so a suite that never
submitted the form compared five identical idle forms and called them indistinguishable.

**The kill count did not move — 18/18 before and after.** Only the canary's breadth did, and coverage was
already 23/23 because each AC1 case had a targeted row. A suite can be fully covered by targeted rows and
still have a case that cannot tell whether anything happened; the canary is the only instrument that
reports it, and only if you read **which** cases it killed rather than whether it killed.

## 3 · Why this is the same lesson twice in one task

Phase 7 fixed AC5 for this exact reason — `text.length > 20` passes on a form's own heading — and I did not
carry the correction to AC1 in the same pass. Both now assert the surface's **own outcome marker**.

> A lesson learned on one instrument has to be applied immediately to every instrument that shares its
> shape. Otherwise the second occurrence is found by a reviewer, or by nobody.

Recorded as a standing rule rather than a T58 note, because the shape recurs: any assertion of the form
*"the render is non-trivial"* is a weaker claim than *"the render reached the outcome"*, and the two are
easy to mistake for each other.

## 4 · Production code

**Unchanged across the whole task.** The tree is clean; every mutant reverted, including the three that
touch `contracts/api/auth.yaml`.

**Phase 10 complete.**
