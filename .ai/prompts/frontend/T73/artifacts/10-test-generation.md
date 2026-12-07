<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T73 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/09-review-resolution.md`, suite at `4de888bc` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-run.txt` |

## 1 · Full re-run against the Phase 9 suite

| | |
|---|---|
| Rows | **25**: 1 canary, 24 regressions (22 from Phase 7, 2 `PH9`, 1 `PH10`) |
| Baseline | 0 failed of **2676** |
| Result | **24 / 24 killed**, canary killed, **0 survivors, 0 broken, 0 disagreements** |
| Per-case | **17 / 17** cases kill at least one row, all "own" |

| Case | Rows |
|---|---|
| fixtures | 1 |
| AC1 location / requests / bearer | 3 / 4 / 4 |
| AC2 graph probe / all-caps cut / plain-strings cut / needles / negative | 2 / 2 / 3 / 1 / 4 |
| AC3 sentinels / views / `en.mfa` | 1 / 6 / 3 |
| AC4 sentinels / no bootstrap route / one MFA route | 1 / 1 / 2 |
| AC5 three endpoints / T70's judgement | 2 / 1 |

## 2 · Vacuity hunted, and what it found

| Suspicion | Measured | Verdict |
|---|---|---|
| **The route-import reader sees only the wizard's import.** Both cut cases pin only `ACCOUNT_PATH`, so a reader narrowed to `'../../app/routes'` would read one of six importers | The reader sees all six (`authorizeRequest`, `cleanReauth`, `endSession`, `RedirectToSignIn`, `returnTarget`, the wizard) and seven names. **TR-T73-25** narrows it: **KILLED**, by the all-caps case's own probe, whose sample specifier is `'../app/routes'` | **Covered.** The row stays, so the probe's second role is pinned and not an accident |
| The plain-strings reader's list branch never meets real data | `AUTHENTICATED_ROUTE_PATHS` reaches it through `returnTarget.ts`. The branch is also probed both ways | Covered |
| AC3's views are all the same view | The driver records four distinct steps, and the case asserts the step list | Covered (canary, TR-T73-15) |
| The catalogue case reads an empty section | More than 40 values, each a string; TR-T73-8 dies only here | Covered |
| A needle fires on comments, so the L5 header satisfies it | Each needle is proven blind to `/* */` and `//` | Covered |

**No new vacuity.** The one finding of this phase cycle was Phase 9's (Kimi 4.2), already fixed.

## 3 · Gates

| | |
|---|---|
| Named suite | **17 / 17** |
| Whole suite | **2676 / 2676**, 58 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Harness | **24 / 24 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **17 / 17** |
