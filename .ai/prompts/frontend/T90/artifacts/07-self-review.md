<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T90 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 25 rows (1 canary, 22 killable, 2 equivalent survivors). Machinery byte-identical to T89's.
Every anchor asserted unique before writing.

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-23 | 21 / 21 killable killed; canary live; 23 survived as predicted. **Row 2 killed only `inherited`** (a disagreement) |
| The per-case audit | the four "offered on" cases, DELETED and COMPLIANCE were **unkilled**, and the reason was a **production defect**, below |
| Fix `1767699d` (committed and pushed before rerunning) | Remove asks its own gate |
| Pass 2 (`pass2-row1`-`4`): rows 1-4 rerun after the fix | **all killed own**, 0 disagreements |
| Pass 2 (`pass2-row24`, `25`) | 24 killed own; 25 survived as predicted. The first attempt **refused to run**: its clean baseline had 8-13 unrelated files failing, a different set each time, during a batch that overran 600 s. The rerun's baseline was clean. Recorded as load, not a mutant |
| **Total** | **22 / 22 killable killed** |

## 2 · The defect the audit found

I placed the Remove button **inside** Assign's `OFFERED.assignRole(account)` block. So `OFFERED.removeRole`, the gate D1
froze, decided only whether Remove's **step** opened, never whether the button **rendered**. Pass 1 could not see this:
rows 3 and 4 were killed through the step guard. Row 2 was caught only by another suite. And the six cases about where
Remove is offered were killed by **no** row. It is invisible today because the two gates are the same predicate. It
would have become a live bug the day they diverged, for example offering Remove on a DELETED account to clean up its
roles.

Fixed: the field shows if **either** action is offered, and each button asks its own gate. Row 25 (the field gated on
Assign alone) survives **by equivalence** while the gates agree.

## 3 · Per-case (canary excluded)

**27 / 28.** The one left is the `tasks.md` record.

## 4 · Equivalent survivors

- **23**: Remove's Cancel key swapped for Assign's. Both say "Cancel".
- **25**: as §2.

## 5 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 Remove beside Assign, not on DELETED, its own gate | yes, **after the fix** | 1-4, 24 |
| D2 one `openRoleStep`; the same refusals; Enter is Assign | yes | 5, 6, 12, 13 |
| D3 a streamed `DELETE`; 204 success; the lines; re-read | yes | 7-10, 14-16, 20 |
| D4 copy, "directly" and the caveat pinned by value | yes | 17-19, 21, 22 |
| D5 no self-ADMIN refusal | yes (nothing reads `sub`; T30 green) | — |

## 6 · Gates

Named **28 / 28**; whole **3033 / 3033**, 74 files; `tsc` 0; `oxlint` 0.

## 7 · Open

FU-T90-1 (owner: the server should refuse an ADMIN removing its own ADMIN, and the last ADMIN), FU-T89-2 (contract
lists only 204, widened to removeRole), OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1.
