<!-- MODEL: Claude Opus 5 — Phase 12 (Test Review Response). -->

# frontend · T56 · Phase 12 — Test Review Response

| | |
|---|---|
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Result** | 9 findings, **none requiring a change** · independently re-verified |

## Independent verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| `vitest run` (harness baseline) | **0 failed of 2291** |
| `10-mutation-harness.py` | **12/12 killed**, canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

Log: `artifacts/12-mutation-run.txt`.

**One claim was checked rather than accepted.** R6 states the canary kills 10 cases. Phase 7's log showed a
different count for an earlier version of the suite, so the number was re-derived from this run's
attribution rather than carried over: **10 cases**, confirmed. The standing rule in this project is that
several Kimi findings have been factually wrong or already resolved, so a number quoted back at me is still
a claim to verify.

## The nine findings

All **Positive** or **Observation**; no test changes requested, and none needed. R1–R5 confirm the Phase 9
and Phase 10 work from the other side: the header rewrite is load-bearing, AC10 reads both screens, TR132
proves the catalogue record measurable, coverage is 22/22 with no excuses, and the Phase 7 instrument set
survived the header rewrite unchanged.

**R9 names the lesson I most want carried**, and it is a correction to my own earlier reasoning rather than
to the code:

> *"unreachable by production mutant" was an overclaim for cases asserting on source comments.*

Phase 7 wrote that exemption for two cases and a reviewer found a real stale header hiding behind one of
them. The distinction that actually holds: a case asserting on an **artifact** is beyond a production
mutant's reach; a case asserting on a **source comment** is not, because the comment lives in a file the
harness can edit. Both of T56's record cases are now measured — TR131 and TR132.

**Phase 12 complete.** No production or test code changed.
