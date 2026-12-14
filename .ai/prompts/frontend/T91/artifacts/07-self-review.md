<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T91 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the fifty-fifth copy of the machinery, byte-identical from `as_tuple` to its final return.
Every anchor was asserted to match exactly once.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 29: canary (1), 26 killable (2-27), 2 predicted equivalents (28, 29) | baseline 0 / 3061; canary **killed**; **26 / 26 killed own**; 28, 29 **survived as predicted**; 0 broken; 0 disagreements |
| 2 (`07-harness-run-pass2-row30.txt`) | 30 | **killed own** (and T89's own suite) |

Equivalents: 28 and 29 swap Cancel and Confirm for Assign role's keys, which carry the same words ("Cancel",
"Assign"). No observable change.

## 2 · Per-case audit (canary excluded)

**27 / 28** cases are killed by a non-canary row. The exception is `still records T91 in tasks.md`, a static record
that no production mutant reaches (as in T90).

Pass 2 exists because of this audit. "A sendable template clears its own refusal" was killed only by row 8, which
targets the case's FIRST clause (the role refusal must not mark the template field). Nothing targeted the clearing
clause. Row 30 drops `setRefused(false)` and is killed by that case.

Read for passing-for-the-wrong-reason:

| Case | Why it measures its claim |
|---|---|
| AC2 "its own step … from the TEMPLATE field" | the role field is filled with a DIFFERENT name first, so row 6 (reading the role field) produces the wrong step and is killed here |
| AC2 Enter per field | the template step is asserted open before the role Enter; then the role step is open and the template step is not (row 11) |
| AC5 refusals | assert the template line present AND the role line absent AND only the template field marked (rows 7, 9, 10) |
| AC6 supersession | both fields are asserted empty beside B (row 17), and the late line is asserted absent |
| AC4 409 | the 1-read count catches a re-read on conflict; the line pins "Nothing was assigned." via AC3's copy case (row 25) |

## 3 · Review of the code

- `isRoleAction()` replaces two `||` chains, so a fourth role action (T92) cannot be missed in one of them. Rows 14
  and 13 exercise it.
- The snapshot state is still named `pendingRoleName`; it now carries a template name for this action. Recorded in 05;
  not renamed, to keep T89-T90's harness anchors valid.
- No module-scope mutable state was added (FU-T39-1).

## 4 · Gates

Named **28 / 28**; whole **3061 / 3061**, 75 files; `tsc` 0; `oxlint` 0. One whole-suite timeout under a host load of 22
on 8 cores; not reproduced in two reruns (06 §4).
