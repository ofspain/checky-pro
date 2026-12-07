<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review + mutation). -->

# frontend · T73 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/06-implementation.md`, the suite at commit `78596934` |
| **Produces** | `artifacts/07-self-review.md`, `07-mutation-harness.py` (37th copy), `07-mutation-run.txt` |

## 1 · Harness result

| | |
|---|---|
| Rows | **22**: 1 canary, 21 regressions |
| Pass 1 | 20/21 killed, canary killed, **1 BROKEN** (TR-T73-12) |
| Pass 2 (row 12 repaired, run alone) | **1/1 killed** |
| **Total** | **21/21 killed, canary killed, 0 survivors, 0 broken, 0 disagreements** |
| Baseline | 0 failed of 2675 |

**TR-T73-12 was broken by its own anchor.** It added `MFA_PATH` to `PUBLIC_ROUTE_PATHS`, but `MFA_PATH` is
declared at `routes.tsx:119`, after the public list at `:99`. Naming it there throws in the temporal dead zone
when the module loads, and 2064 tests never ran. The harness scored it BROKEN, not killed, which is the
point of that check. The row now adds the literal `'account/mfa'`. That is the same regression, and it kills
AC4's one-MFA-route case and AC1's driver.

## 2 · Per-case audit — 16 / 16 measured

| Case | Killed by |
|---|---|
| fixtures | TR-T73-22 |
| AC1 location / requests / bearer | -1 (canary), -12, -15; requests and bearer also -16 |
| AC2 graph probe | -17 |
| AC2 cut honesty | -5 |
| AC2 needle sentinels | -19 |
| AC2 negative over the graph | -2, -3, -4, -18 |
| AC3 expression sentinels | -20 |
| AC3 rendered views | -1, -6, -7, -9, -12, -15 |
| AC3 `en.mfa` values | -6, -8, -9 |
| AC4 bootstrap sentinels | -21 |
| AC4 no bootstrap route | -10 |
| AC4 one MFA route | -11, -12 |
| AC5 three endpoints | -13 (and the canary, see §3) |
| AC5 T70's judgement | -14 |

Every row was killed by **this** suite ("own"). The rows that matter most each kill **exactly the case named
for them**: -8 (an unrendered `mfa.*` value) dies only in the catalogue case, -7 (home) only in the views
case, and -4 (a role gate in `routes.tsx`) only in the graph negative. That last one proves the route table
is scanned even though it is not expanded.

## 3 · What the audit read past

- **The canary also kills AC5's endpoint case, incidentally.** Its mutant spells
  `'/accounts/me/mfa/totp/nowhere'`, which is a fourth MFA path string. The kill is real but
  not the reason the canary exists: the driver's three AC1 cases and the views case are. TR-T73-13 is AC5's
  own row.
- **TR-T73-18 is Phase 3's design, measured.** Expanding `routes.tsx` makes the graph negative fail on
  `idTokenNonce.ts`'s legitimate `atob`/`split('.')`. That is frozen D1's reason, now executable.
- **TR-T73-20 is Phase 6's finding, kept.** The singular-only `ROLE` is killed by the plural loop the
  sentinel case gained when it caught the gap.

## 4 · Self-review against the frozen brief

| Check | |
|---|---|
| No production file changed | `git diff --stat 918b72db -- frontend/src ':!*.test.tsx'` is empty |
| T28's and T70's suites untouched | yes (T70 is mutated only inside the harness, and reverted) |
| Every negative probed | the driver per step; graph roots; needle and expression sentinels; non-empty `sent`, route sets and `en.mfa` |
| Comments cannot satisfy or trip AC2 | each needle is proven blind to `/* */` and `//` |
| D3 narrowed | Phase 5 §0: the eleven-path pin is `routesResolveUnderAppPrefixOnly.test.tsx:271`'s, and it is cited |

**No finding in the suite.** One finding in the harness (row 12), fixed and re-run.
