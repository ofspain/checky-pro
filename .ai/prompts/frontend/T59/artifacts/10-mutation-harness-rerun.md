<!-- MODEL: Claude Opus 5 — Phase 10 (Mutation Harness Re-run). -->

# frontend · T59 · Phase 10 — Mutation Harness Re-run

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Produces** | `artifacts/10-mutation-harness.py`, `artifacts/10-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2335, exit 0
regressions:   20/20 killed
canaries:      ['TR-T59-13'] - none survived, kills 4 cases
survivors:     none
broken:        none
disagreements: none
```

**Coverage: 21 of 21 cases hold a targeted kill.** Nothing canary-only, nothing excused.

---

## 1 · Two rows for Phase 9's change

| Row | Target | Kills |
|---|---|---|
| **TR-T59-20** | renames the cited assertion in `verifyFailureShowsOneUniformMessage.test.tsx:470` | the citation case — and nothing else |
| **TR-T59-21** | the transport stops recording posted paths | **both** AC1 equivalences |

TR-T59-20 is the row that makes citing defensible. A citation is only worth more than a duplicate if its
breaking is *detected*, and this proves it: delete the assertion T59 depends on, and T59 fails.

TR-T59-21 guards the field Phase 9 added. With `sent` never recorded, AC1 compares three identical **empty
lists** — the vacuity that cost T58 two rounds, arriving in a brand-new field the moment one was introduced.
It kills both equivalences, which is the mirrored result the plan asked for.

## 2 · The preflight caught a row Phase 9 had silently broken

`TR-T59-8` anchored on `outcomeOf`'s return statement — **the exact line Phase 9 edited** to add `sent`. Its
anchor matched **0 times**, and a 0-match anchor prints `BROKEN`, which is not a survivor, so the run would
have ended `survivors: none` with the score quietly overstated by one.

The single-match assertion over all 21 rows reported it before anything ran. Re-anchored on the current
line, read from the file.

> **An edit in one phase can invalidate an anchor written in another.** The preflight is not only for newly
> written rows; it has to re-run over *every* row after any change to a mutated file.

## 3 · Canary reach is still 4, and still honestly reported

The canary answers every state with a `200`: both AC1 equivalences and both AC6 clock cases fail. It does
not reach AC5, the leak checks, or the citation — all covered by targeted rows. Phase 9 added a case and did
not widen the canary, so the number did not move, and claiming otherwise would be the error T58's Phase 10
flagged.

## 4 · Full row set

All 21 `KILLED/own`. The set now covers, per surface where a surface exists: the body read, the timer, the
leak render, the endpoint citation, the `sent` recorder, the style collector's two halves, both contract
blocks, the enum, `response.ok` vs `status`, the `canReadError` flag, the fixture list, a fixture's
distinctness, and three cross-suite citations.

## 5 · Production code

**Unchanged** across the whole task. `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml`;
tree clean, every mutant reverted.

**Phase 10 complete.**
