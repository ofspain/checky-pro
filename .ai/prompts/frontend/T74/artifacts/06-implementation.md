<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T74 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/05-implementation-plan.md` |

## 1 · What changed

| File | Change |
|---|---|
| `features/api-keys/ApiKeysScreen.tsx` | **new**: the create form, six states, status-only branching, a ref guard, the 201 streamed and not read |
| `app/ui/TextField.tsx`, `app/ui/index.ts` | **new primitive**, the eighteenth |
| `app/routes.tsx` | `API_KEYS_PATH`, the fourth authenticated element |
| `i18n/catalogue.ts` | `apiKeys`, nine keys |
| `features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **new**: 19 cases, fixtures + AC1-AC7 |
| 11 cross-cutting suites | Phase 5 §2 |

## 2 · What the work found

1. **T28's catalogue table is a budget, not a count.** I wrote `two-factor: 9` and a comment saying the
   number was "read from this scan's failure". It was not: I set it before running. Then I wrote a second
   comment saying the case "fails at 8 and at 10", and **measured that both pass**. `unexplained()`
   (`sasRefusal…test.tsx:450-458`) spends a budget per row, so a count set **too high passes silently** and
   leaves room for one more unexplained string. Measured properly: **7 fails, 8 passes**, so the row is 8.
   The `set up two` row fails at 0. The L2 suite's new `mfa` row was checked the same way: 1 fails, 2
   passes. The comment now records the budget semantics, so the next task does not guess high. **This
   is a pre-existing property of T28's table, not a T74 defect**: every row in it can be set too high
   unnoticed. Recorded as `FU-T74-1`.
2. **T70's sentence was false.** *"T74 reads whether MFA is confirmed"* is impossible: no read exists. It is
   corrected in place, and T70's assertions (which pin `tasks.md`, not the prose) are unchanged.
3. **The named suite passed 19/19 on its first run.** That proves nothing about whether its cases can fail,
   which is Phase 7's job.

## 3 · Gates

| | |
|---|---|
| Named suite | **19 / 19** |
| T28 suite | **48 / 48** |
| Whole suite | **2697 / 2697**, 59 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
