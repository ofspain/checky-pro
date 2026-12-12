<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T78 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T78 — List never shows a secret (R25) |
| **Consumes** | `artifacts/09-review-resolution.md` |

## 1 · The gap Kimi's §4.4 exposed, measured before the fix

| Row | Before (six spied) | After (every method) |
|---|---|---|
| TR-T78-15 `console.table(data)` | **KILLED/own** (`10-…-row15-before.txt`): Node's `table` routes through `log`, so the six-name spy saw it **by accident** | KILLED/own |
| **TR-T78-16 `console.dir(data)`** | **KILLED/inherited only** (`10-…-row16-before.txt`): T78's AC6 **missed it**; only `tokensAreNeverWrittenToAnyStorage`'s tree-wide console ban caught it | **KILLED/own** (`10-…-row16-after.txt`) |

**Fix:** AC6 spies every function-valued member of `console`, with two probes so the set cannot silently shrink
(more than 15 methods; `dir` among them).

## 2 · Other vacuity hunted

| Suspicion | Verdict |
|---|---|
| A negative over a surface that never rendered | Every case asserts its positive first (07 §3) |
| The secret needle matched inside the handle | The fixture pin asserts the handle does not contain the secret half |
| `window.history.state` under a memory router | Inert, recorded in 07 §4; the router's `location.state` is the live surface |

## 3 · Totals

| | |
|---|---|
| Rows | **16**: 1 canary, 15 regressions |
| Result | **15 / 15 killed, all own**, canary live, 0 broken |
| Named / whole suite | **26 / 26**; **2759 / 2759** (see §4) |
| `tsc` / `oxlint` | 0 / 0 |

## 4 · A second uncaptured flake

The first whole-suite run after the fix had **2 failures** whose names were not captured (the output was piped
through a filter); the immediate rerun and three more were green. T77 recorded one too. Every whole-suite run is
now saved to a file. Result of the capture runs: see §5.

## 5 · Capture runs

**Eight** consecutive whole-suite runs after the fix, each saved in full: **2759 / 2759 every time**. The flake was
not reproduced and is **not explained**. What is known: it hit 1 test (T77) and 2 tests (here), each time on the
first whole-suite run right after a harness run, and never on a rerun. A future occurrence must be captured from the
saved output, not a filtered pipe. Recorded as `OQ-T78-2`.
