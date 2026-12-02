<!-- MODEL: Claude Opus 5 — Phase 10 (Mutation Harness Re-run). -->

# frontend · T56 · Phase 10 — Mutation Harness Re-run

| | |
|---|---|
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/09-review-response.md` |
| **Produces** | `artifacts/10-mutation-harness.py`, `artifacts/10-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2291, exit 0
regressions:   12/12 killed   (11 in the logged run + TR132, added after it)
canaries:      ['TR129'] - none survived
survivors:     none
broken:        none
disagreements: none
```

**Coverage: 22 of 22 cases hold a targeted kill.** No canary-only cases, no unmeasured cases.

---

## 1 · Every Phase 7 row kept its outcome

TR120–TR128 and TR130 all killed `own` again, unchanged by Phase 9's production edit. The rewritten
`RegisterScreen` header touched prose only, and the widened AC10 case did not disturb any existing
instrument.

## 2 · TR131 closed the finding, and TR132 closed its cause

Phase 9 added **TR131** for Kimi's I15 — the stale *"NOTHING BRANCHES ON THE RESPONSE"* paragraph. It
kills, so the record can no longer rot silently.

But the reason I15 reached a reviewer at all is that **Phase 7 named two record cases as unreachable by any
production mutant and accepted both.** One of them was hiding the finding. Naming a case as unmeasurable
is a claim, and that claim was false — the record *is* in a production file, so a mutant can reach it.

So the second one got a row rather than a second exception. **TR132** removes the `D-T55-2` discharge note
from the catalogue and kills the case that asserts it. The denominator is now **22 of 22**, with nothing
excused.

> The lesson is narrow and worth carrying: **a case that asserts on a record is still measurable if the
> record lives in a file a mutant can edit.** "No production mutant can reach it" was true only of cases
> asserting on *artifacts*, not of cases asserting on *source comments*.

## 3 · Rows

| Row | | Outcome |
|---|---|---|
| TR120 | breach sentence hardcoded **instead of** `detail` | killed |
| TR121 | hardcoded sentence **beside** the correct read | killed |
| TR122 | registration navigates on any resolved response | killed — **the shipped bug** |
| TR123 | registration branches on `response.ok` | killed — **the wrong repair** |
| TR124 | the mismatch arm renders `detail`, showing nothing | killed |
| TR125 | `detail` taken without checking the string shape | killed |
| TR126 | `parseAs` dropped from change-password | killed |
| TR127 | the screen **matches** `detail` for "breach" | killed |
| TR128 | T57's cited case renamed | killed |
| TR130 | `parseAs` dropped from **registration** | killed |
| TR131 | the stale *"nothing branches"* header restored | killed — **Kimi's I15** |
| TR132 | the `D-T55-2` discharge note removed | killed — **the last record case** |
| TR129 | canary: every reply is 204 | killed |

## 4 · No production code changed in this phase

Phase 9's header rewrite was committed before this run. Phase 10 added two harness rows and nothing else;
the tree is clean and every mutant reverted.

**Phase 10 complete.**
