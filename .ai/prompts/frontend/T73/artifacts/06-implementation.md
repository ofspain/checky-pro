<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T73 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` (new, 16 cases) |

## 1 · What changed

**One new file. No production file changed**, as frozen. T28's and T70's suites are untouched.

| AC | Cases |
|---|---|
| fixtures | 1 |
| AC1 | 3 |
| AC2 | 4 |
| AC3 | 3 |
| AC4 | 3 |
| AC5 | 2 |
| **Total** | **16** |

## 2 · What the first run found, in the instrument

1. **`ROLE` missed plurals.** As first written, `/\b(merchant|admin(istrator)?|privileged?|roles?)\b/i`
   did not match *"required for merchants"*. Its own sentinel case failed, which is the point of a sentinel.
   It is now `merchants?|admin(istrator)?s?|privilege[ds]?|roles?`, and a loop of five plurals pins it.
   Without the sentinel, AC3 would have passed over a screen telling *merchants* that two-factor is
   required.
2. **The final location carries the basename.** The memory router reports `/app/account/mfa`. The case now
   compares against `${APP_BASENAME}/${MFA_PATH}`.
3. **The graph resolver** first rebased each import on the process's working directory rather than `src/`.
   Fixed before the run that counted.

## 3 · Gates

| | |
|---|---|
| Named suite | **16 / 16** |
| Whole suite | **2675 / 2675**, 58 files (2659 + 16) |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
