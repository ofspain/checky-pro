<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review + mutation). -->

# frontend · T74 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/06-implementation.md`, commit `f150b078` |
| **Produces** | `07-self-review.md`, `07-mutation-harness.py` (38th copy), `07-mutation-run.txt` |

## 1 · Harness result

| | |
|---|---|
| Rows | **29**: 1 canary, 28 regressions (26 in pass 1, 2 `GAP` from the audit) |
| Result | **28 / 28 killed**, canary killed, **0 survivors, 0 broken, 0 disagreements** |
| Baseline | 0 failed of 2697 |

## 2 · Per-case audit — 19 / 19 measured, canary kills excluded

Every case is killed by at least one non-canary row. Two were covered only coarsely after pass 1, and got
a row each:

| Case | Pass 1 | Added |
|---|---|---|
| AC1 renders heading, labelled field, submit | killed only by TR-T74-20 (route removed), which kills every driver | **TR-T74-28**: the label loses `htmlFor`. Killed by this case alone |
| AC3 byte-identical copy, neither title | killed by -2 and -20, neither of which renders a title | **TR-T74-29**: the copy echoes the measured title. Killed by this case alone |

The two design errors Kimi's Phase 3 proposed are rows, and both die: **TR-T74-5** (copy without the
merchant half) and **TR-T74-18** (the local refusal merged into `'rejected'`). TR-T74-16 writes the 201 body
to `sessionStorage` without ever naming `plaintextKey`, so the source scan cannot see it. **The behavioural
storage search kills it**, which is why AC6 has both halves.

## 3 · What the run found outside T74

- **`FU-T74-2`: no shared suite checks that a field's label is associated with its control.** TR-T74-28
  failed **1** test in the whole tree, this suite's. The primitives census pins label-then-control
  **order** and the tag set, not `htmlFor`/`id`. `EmailField`, `PasswordField`, `TotpCodeField` and
  `Checkbox` rely on their screens' suites for it, if any. Not T74's to fix. The primitives suite should
  own it.
- **`FU-T74-1`** (Phase 6): T28's permitted tables are budgets, so a count set too high passes silently.

## 4 · Self-review against the frozen brief

| Check | |
|---|---|
| D1 copy, exactly | `catalogue.ts`, and AC4 pins both halves (merchant and two-factor) |
| D2 six states, local refusal separate | yes; TR-T74-18 |
| D4 name as typed, UTF-16 length | yes; TR-T74-10, -12, -13 |
| D5/D6 status-only, stream, key unread | yes; TR-T74-15 to -17; census row `non-reader` |
| D7 ref guard | yes; TR-T74-14 |
| D8 no server string | AC5 over title and `detail`, including the 409's account UUID; TR-T74-29 |
| D9/D10 | `API_KEYS_PATH` in place; `TextField` with `type` inside |
| Out of scope respected | no list, no revoke, no key display; MFA screen, T73 suite, `spec/**` untouched |

**No finding in the implementation.** Two coverage gaps closed by rows; two follow-ups recorded for other
owners.
