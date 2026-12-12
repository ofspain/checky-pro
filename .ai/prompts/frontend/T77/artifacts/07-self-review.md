<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-Review). -->

# frontend · T77 · Phase 7 — Self-Review

## 1 · Mutation result (`07-mutation-run.txt`, pass 2)

| | |
|---|---|
| Baseline | 0 failed of **2752** |
| Regressions | **32/33 killed**, all `KILLED/own`; 0 BROKEN; **disagreements: none** |
| Canary | TR-T77-1 (list never renders) killed 11 cases; scored apart |
| Survivor | **TR-T77-34**, predicted: a field read through a type cast escapes the `key.` source scan. Recorded as the scan's limit, below |

## 2 · Pass 1 → pass 2 (`07-mutation-run-pass1.txt`)

| Finding | Fix |
|---|---|
| **TR-T77-28 SURVIVED**: the latest-wins guard on the FAILURE arm. No case had a stale load *fail* after a newer one loaded | New case *"does not let a slow first load that FAILS mark a newer, loaded list as failed"*; it kills 28 alone |
| **Per-case audit:** the source-scan case *"never spreads or iterates…"* was killed by **no** row (every leak row was visible on screen, so behaviour caught it first) | TR-T77-31 (spread onto `FieldList`), -32 (`Object.entries`), -33 (`key.secretHash` read): each invisible on screen, **each killed only by the scan** |

## 3 · Per-case audit (canary excluded)

All 19 cases are hit by at least one non-canary row except two **record** cases that no production mutant can reach,
by construction: the fixture-shape pin (test-side data) and the tasks.md citation (spec text). The narrowest
targets: TR-T77-28 → one case; TR-T77-20/21 → the loading/empty cases plus the mount row; -31/-32 → the scan only.

## 4 · Limits, recorded

- **TR-T77-34.** The scan matches `key.<field>`; `(key as X).secretHash` does not match. A cast read that
  *renders* is still caught behaviourally (TR-T77-3 is exactly that, killed by the AC4 case). What escapes is a
  cast read that renders nothing, which cannot leak by itself. `tsc` also stops the plain form (`KeyMetadata` has
  no such field), which is why TR-T77-33 also failed `lintRejectsHandWrittenBackendFetch`'s typecheck.
- **One unexplained full-suite failure** before Phase 6's commit (06 §4); not seen in six full runs since (four
  manual, two harness baselines).
- `Timestamp` format is asserted by mirroring `Intl` with the same options (frozen item 7: secondary). TR-T77-18
  (`en-GB`) shows it is not vacuous.

## 5 · Against the frozen brief

AC1-AC8 each have killed rows. D1-D8 implemented as frozen; no renegotiation. `OQ-T77-3` (T78 shares this suite) and
`design.md:131` carried to Phase 8.
