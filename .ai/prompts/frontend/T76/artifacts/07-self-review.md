<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review + mutation). -->

# frontend · T76 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Produces** | `07-self-review.md`, `07-mutation-harness.py` (40th copy), `07-mutation-run-pass1.txt`, `07-mutation-run.txt` |

## 1 · Harness result (the record run)

| | |
|---|---|
| Rows | **13**: 1 canary, 12 regressions |
| Result | **12 / 12 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **14 / 14** killed by a non-canary row |
| Baseline | 0 failed of 2729 |

## 2 · The rows that carried the task

| Row | What it proves |
|---|---|
| **TR-T76-2 = TR-T75-33** | **Killed (5 cases).** The mutant T75 could only record as equivalent, because `'idle'` hides it, dies to the committed-state walk. The hand-over is closed |
| **TR-T76-3** a `useRef` stash | **Killed (5).** The row Kimi's Phase 3 source pin could not have seen: no `setCreatedKey` call changes |
| **TR-T76-10** a module-scope holder | **Killed (23)**, but **not by the walk**, which reads hook state only. It dies because it is restored on the next mount and **displayed**. A module holder that is never displayed is invisible to this suite, and to any render suite |

## 3 · What pass 1 found (10/11)

| Row | Why | Resolution |
|---|---|---|
| **TR-T76-12** the walk collects depth-0 strings only | **Survived.** The instrument's own case proved it finds a string that IS a hook value, never one NESTED in it. A `{ current }` ref and the router's state object are both nested | The instrument case now also requires the router's pathname, two levels down. Killed |
| The worker-policy case | **Killed by nothing** (per-case audit) | **TR-T76-13**. Its first draft deleted the prefix and scored **BROKEN**: the worker suite builds one case per prefix with `it.each`, so two tests simply vanished. The machinery reads that as a file that did not load. Renamed rather than deleted: killed |

## 4 · Self-review against the frozen brief

| Check | |
|---|---|
| D1 committed tree, throws by name, sentinel in the driver | yes; TR-T76-11, -12 |
| D2 secondary pin on `dismiss()` | yes; killed by TR-T76-2, -5 |
| D3 no production change | yes; no case failed on T75's screen |
| AC2-AC5 | rows 3-10 |
| D4 clipboard and alternate buffer recorded, not tested | yes |

**No implementation finding.** One instrument blind spot (nested strings) and one uncovered citation, both closed.
A harness pitfall worth keeping: **deleting an `it.each` source shrinks the run, and the machinery scores it as a
load failure.**
