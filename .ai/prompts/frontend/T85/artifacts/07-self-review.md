<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T85 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 33 rows (1 canary, 31 regressions, 1 predicted survivor). Machinery `def as_tuple` →
`return 1 if broken else 0` byte-identical to T84's (checked). Every anchor asserted unique before writing.

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-27 | **25 / 25 killed**, all own; canary live (15 failed); row 27 survived as predicted; 0 broken |
| Pass 2 (`07-mutation-run-row28`-`33`), from the per-case audit | **6 / 6 killed**, own, 0 disagreements |
| **Total** | **31 / 31 killed**; 1 predicted survivor |

**My copying error, recorded.** Pass 1 printed `disagreements: ['TR-T84-22', … '-25']`. I copied T84's file to the
end, not to `return 1 if broken else 0`, so T84's pass-2 block (rows T84-21…25) came with it and ran against T85's
code. All five were killed; four disagree only because, in T85's harness, a T84 row's own suite is not this
task's. The block was removed before pass 2. T85's rows are unaffected: each reverts independently.

**Row 27 (predicted survivor):** COMPLIANCE's 401 branch removed shows the may-not-have line instead of nothing. No
case drives a 401 on either surface (T84 neither). Carried as **OQ-T85-4**.

## 2 · Per-case (canary excluded)

**22 / 23.** Pass 1 left six unkilled: `["ADMIN"]` no form (row 28), the three offered states (29; LOCKED alone 30),
ADMIN 409 (31), `tasks.md`. And two that only row 3 killed:

**Row 3's breadth is not coverage.** Giving COMPLIANCE the lookup kills **every** COMPLIANCE case. The reason is
that `typeValue` types into the first field, which becomes the lookup's. The
"no key name leaks" case (row 33) and 500 (row 32) had only row 3 plus generic focus row 18, so both got a
targeted row. The one left is the `tasks.md` record: static, as in T84.

## 3 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 ADMIN wins; COMPLIANCE form | yes | 1, 2, 3, 28 |
| D2 server's rule, T28-visible | yes; T28 kills 4-6 too | 4-9, 29, 30 |
| D5 snapshot; nothing while busy | yes | 10, 12, 13, 14, 23 |
| D6 status only, body unread | yes; json/text spies | 11, 15-17, 24, 26, 32, 33 |
| D4 | **deviation**: no `suspendByIdAction` (two "Suspend" buttons at once) | 06 §2 |
| AC6 "T82-T84 suites unchanged" | **deviation**: three COMPLIANCE cases re-anchored on the lookup button | 06 §2 |

## 4 · Found on the way

`SubmitButton` accepted no `aria-busy`, and TypeScript does not check hyphenated JSX attributes, so it was
**silently dropped**. AC5 caught it; row 25 pins it. No other primitive drops an attribute (grep).

## 5 · Gates

Named **23 / 23**; whole **2900 / 2900**, 69 files; `tsc` 0; `oxlint` 0.

## 6 · Open

**OQ-T85-4** (401 on the admin surfaces, uncased); OQ-T85-3 (COMPLIANCE can probe IDs: server's); OQ-T83-4;
OQ-T82-1; FU-T39-1.
