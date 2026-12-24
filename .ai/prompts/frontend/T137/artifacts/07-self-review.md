<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T137 · Phase 7 — Self Review

## 1 · Harness: 13 rows over two worktrees, all KILLED

| Row | Weakening | Killed by (new cases only) |
|---|---|---|
| 1 | CANARY: nothing derived is scanned | scored apart |
| 2 | the recited list returns (only `checky-local-only`) | **the every-value control alone**: it exists for this row |
| 3 | `infra/local` not read | the floor, the named locations, the exclusion, the every-value control |
| 4 | `password` not a secret name | the floor, the named locations, the planted tree |
| 5 | `${X:default}` default ignored | the floor, the named locations, the planted tree |
| 6 | 64-hex not derived | the floor, the named locations, the planted tree |
| 7 | a quoted value not derived | the floor, the named locations, the planted tree |
| 8 | an unquoted value not derived | all of the above |
| 9 | the floor rises to 30 | all of the above |
| 10 | a hit prints its value | see §2 |
| 11 | `ETHEREUM` no longer excluded | the live scan and the exclusion case |
| 12 | only the first value scanned | the every-value control |
| 13 | **real leak:** the e2e password in `main.tsx` | **the live scan**: "contains no secret-shaped value and no real platform value" |

Regressions 6/6 and 6/6, plus the canary, matching the 13 rows sent. Row 13's value was never known to T13: before this
task the bundle could have shipped it unnoticed.

## 2 · Row 10 found a case that measured nothing

Row 10 was KILLED on the first run, but **not by "a hit names the setting and never prints the value"**. That case checked
the test's own `realHit` helper, never `scanBundle`'s report. Rewritten (9e027aca) to plant the value in a temp tree and
read what `scanBundle` itself reports. Row 10 was re-run alone: that case now kills it.

## 3 · Per-case

| Case | Reached by a row |
|---|---|
| The floor, the named locations, the planted tree, the exclusion, every value scanned, never prints | yes |
| "reads no file under `infra/deploy/`" | **no row.** A row would make the test read the deploy secrets, which this task never does. It is a structural guard, asserted on the roots list and on every derived location |
| The record | record case, unmeasurable by design |
