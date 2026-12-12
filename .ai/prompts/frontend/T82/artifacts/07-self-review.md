<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T82 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T82 — adminGetAccount (R27, D-033) |
| **Production code** | drafted by Kimi (`5154a204`), reviewed and corrected at Phase 4 (04 §5) |
| **Harness** | 46th copy, machinery byte-identical to T81's |
| **Runs** | `pass1` (rows 1-20); rows 12, 14, 18, 19, 20 alone after new cases; rows 21, 22 alone (pass 2) |

## 1 · Result

| | |
|---|---|
| Regressions | **20 / 20 killed, all own** (rows 2-11, 13-22) |
| Equivalent | **TR-T82-12**: clearing `account` on a new lookup is redundant with the render guard (`status === 'result'`). Recorded as `survivor`; TR-T82-22 removes both guards and is killed |
| Canary | TR-T82-1 (lookup never rendered): 27 failures |
| Per-case | **13 / 17** `it` cases by a non-canary row. The rest: "ADMIN sees the lookup" (only the canary removes it); the 401 case (measured equivalent at Phase 4); the `tasks.md` record case. The three `it.each` templates are killed by rows 3, 4, 5, 16 |

## 2 · Pass 1 found five holes in Kimi's suite

Rows 12, 14, 18, 19 and 20 survived. **No case read the result field by field, the busy word, or the in-flight
state.** A swapped field (the email in the ID cell), a missing email, a raw timestamp, and no "Looking up…" on the
button all passed. Three cases were added (`AC8`): label-to-value pairs over the `<dl>`, with the time a `<time>`
carrying the instant and formatted; the busy word; the result cleared while the next lookup runs. Rows 14, 18, 19
and 20 were then killed alone; row 12 proved equivalent (§1).

## 3 · OQ-T78-2, the second half

Rows 14 and 20, re-run alone, each had **one unrelated failure** (`signInStarts…` and `loginChallenge…`), so the
first fix (`aebcbf46`) had closed only the two cases it named. Measured with `digest` slowed by 30 ms for the
**whole run** (a temporary config, deleted): **nine cases in exactly those two files** failed, and every other suite
passed. Both files now count digests in flight and settle when none remain (`61151fc2`).

| Check | Result |
|---|---|
| Normal | 85 / 85 |
| Whole suite with `digest` slowed | **2833 / 2833** |
| Slowed, `SignInScreen`'s guard removed | both double-click cases fail (one per file), nothing else |
| Rows 21, 22 alone afterwards | no unrelated failure |

## 4 · Gates

Named **31 / 31** (+3 `it.each` families); whole **2833 / 2833**, 66 files; `tsc` 0; `oxlint` 0.
