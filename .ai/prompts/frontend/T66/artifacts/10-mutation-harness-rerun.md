<!-- MODEL: Claude Opus 5 — Phase 10 (Mutation Harness Re-run). -->

# frontend · T66 · Phase 10 — Mutation Harness Re-run

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/09-review-response.md` |
| **Produces** | `artifacts/10-mutation-harness-rerun.md`, `artifacts/10-mutation-run.txt` |

| Measure | Phase 7 | Phase 10 |
|---|---|---|
| Rows | 29 | **31** |
| Regressions killed | 28 / 28 | **30 / 30** |
| Survivors / broken / disagreements | 0 / 0 / 0 | **0 / 0 / 0** |
| Canary | killed, 5 cases | killed, **5** cases |
| Per-case targeted coverage | 42 / 42 | **44 / 44** |
| Named suite | 42 | **44** |
| Whole suite | 2380 / 2380 | **2382 / 2382**, 51 files |

`tsc --noEmit` and `oxlint src` both exit 0. Production code unchanged; `REVERT_PATHS` is `frontend/src`.

---

## 1 · The preflight re-ran over every row, not just the new ones

Phase 9 edited the suite, which eight rows mutate. **Every anchor was re-checked for a single match before
the run** — T59's Phase 10 lesson, where TR-T59-8 had anchored on the exact line Phase 9 edited and a
0-match prints `BROKEN`, which is not a survivor, so the score would have been silently overstated.

No anchor had drifted. Phase 9's additions were insertions above the mutated lines rather than edits to
them, which is why — but that is a fact the preflight established, not one I assumed.

## 2 · Both new rows kill exactly one case each

| Row | Killed |
|---|---|
| TR-T66-31 | *"chooses the mask with the LOWEST penalty, not merely a valid one"* |
| TR-T66-32 | *"produces error-correction codewords that satisfy the Reed-Solomon syndromes, at every version"* |

One case apiece, in T66's own suite, and no collateral. That is the right result for a row written against
a specific gap: a broad kill would have meant the mutant was reaching something other than the criterion,
which is precisely how TR-T66-30 failed three times in Phase 7.

## 3 · Coverage moved from 42/42 to 44/44, which is not the same as holding steady

Phase 7 reached 42/42 over 42 cases. Phase 9 added two cases **and** the two rows that measure them, so the
ratio is unchanged while the measured surface grew. Had the cases been added without the rows, coverage
would have read 42/44 — and the honest version of that is the one worth stating: **adding a case lowers
coverage until a row is written for it.**

## 4 · Canary breadth did not move, and should not have

The canary still kills 5 cases: the rendered decode, both AC1 cases, AC5's URI carrier and AC7's render
check. Phase 9's two cases are **entirely independent of what the server answers** — one re-masks a symbol
the encoder built, the other evaluates polynomials — so a different `provisioningUri` leaves both passing.
Reporting 5 rather than implying the canary grew is the point.

The canary reaches no case in AC3, AC4, AC6, AC8, AC9, AC10 or AC11. Those are covered by the thirty
targeted rows.

## 5 · No production code changed

Across Phases 7, 9 and 10 the encoder, the primitive, the screen and the routes are untouched. Both gaps
Phase 9 found were in the instrument: the encoder was **already** choosing the argmin and **already**
producing valid error correction at every version. Finding that out is the whole value — a gap in a
measurement is not evidence of a defect in what it measures, and reporting it as one would be the
over-crediting Kimi warned about in T59's R1.

**Phase 10 complete. Next: Phase 11 — Kimi 2.7's test review.**
