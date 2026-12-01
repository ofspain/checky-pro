<!-- MODEL: Claude Opus 5 — Phase 10 (Mutation Harness Re-run). -->

# frontend · T57 · Phase 10 — Mutation Harness Re-run

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/08-independent-review.md`, `artifacts/09-*` |
| **Produces** | `artifacts/10-mutation-harness.py`, `artifacts/10-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2267, exit 0
regressions:   15/16 killed
canaries:      ['TR114'] - none survived
survivors:     ['TR109']  (declared)
broken:        none
disagreements: none
```

**16 of 17 cases hold a targeted kill.** The one that does not is the recorder control, whose instrument
*is* the canary — stated in Phase 7 §4 and unchanged.

---

## 1 · `REVERT_PATHS` had to be widened before a single new row could run

Phase 9's finding moved the task's scope outside `frontend/src`, so TR115 and TR117 mutate
`libs/ts/api-client/src/index.ts` and `frontend/index.html` — **both outside the old revert set.**

A mutant outside `REVERT_PATHS` is **never undone** and contaminates every row after it. It cost 19 cases
in T14 and 5 in T15. The rule is that anything a row can touch must be revertible, and the check is
afterwards: **the tree came back clean**, with only the two new artifacts untracked.

## 2 · The three rows that make Phase 9's widening a measurement

**29 cases passed the moment `SCAN_ROOTS` grew.** That proves only that the shared client is *clean* — not
that anything would notice if it stopped being. Without these rows the widening is a claim.

| Row | Kills | |
|---|---|---|
| **TR115** a real `sendBeacon` range lookup **in the shared api-client** | AC4's host scan and AC5's beacon scan, plus the behavioural flows | **the widening fires.** Before Phase 9 this file was invisible to every case here |
| **TR116** `SCAN_ROOTS` narrowed back to `frontend/src` alone | **exactly one case** — `reaches BOTH frontend/src and the shared api-client, by name` | the regression Phase 9 fixed cannot return silently |
| **TR117** a second inline `<script>` in `index.html` | **exactly one case** — AC5b | the channel AC5's `<script` needle cannot judge, because the module entry is itself a script tag |

TR116 and TR117 each kill **one** case. That precision is the point: a broad row proves strength, and only
a narrow one proves the case it aims at carries information. TR115 is deliberately broad — the lib is
imported by all three password flows — and its target is reached through the two scan cases.

## 3 · What Phase 10 did *not* change

Every row from Phase 7 kept its outcome: TR100–TR108 and TR110–TR113 killed, TR109 survived as declared,
TR114 killed 7 behavioural cases. **No disagreements, nothing broken, on either run.**

`TR109` has now been declared a survivor and survived **twice**, which is worth saying plainly: the scan
reads code and not prose, and `AppShell.tsx` still carries `innerHTML` in a comment for it to prove that
against.

## 4 · The honest summary of this phase

Phase 10 exists because **Phase 8 raised nothing and Phase 9 found the biggest hole in the task.** The
sequence is the lesson:

1. Phase 7 closed at 12/13 with no disagreements — a clean board.
2. Phase 8 returned 16 findings, all Positive, all accurately cited, and asked nothing new.
3. Phase 9 asked what `production()` could not reach, and the answer was *three files the SPA ships*.
4. Phase 10 turned that fix into three measurements, two of which kill exactly one case each.

**A clean board is a property of the questions asked.** Both prior runs were clean while the suite's
central scan was reading one directory and calling itself tree-wide.

**Phase 10 complete.** No production code changed; the tree is clean and every mutant reverted.
