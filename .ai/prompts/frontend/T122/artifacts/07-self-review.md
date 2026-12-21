<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T122 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 84th copy of the machinery (byte-identical to T121's). It mutates
`ReceiptScreen.tsx`, and `InvoiceDetailScreen.tsx` for the shared reader (row 10). The baseline is 3802/3802.

**Row 4 was first written wrong:** it deleted the status line instead of moving it. It was fixed and **previewed as
mutated code** before the commit.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 1-10 | canary killed; **9/9 killed**; no survivors, none broken |
| 2 (`07-mutation-harness-pass2-only.py`, `07-harness-run-pass2.txt`) | 11-13 | canary killed; **3/3 killed** |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

## 2 · What pass 1 left unmeasured

Three cases were killed in pass 1 **only by their REACHED line**: every mutant that reached them had moved the warning
out of the region, so their own assertion never ran.

| Case | Pass-2 row | Killed |
|---|---|---|
| The signed rows are exactly T114's | 11: the warning, still announced, **also** as a signed row | **yes**, by that case alone |
| The two reads stay two | 12: the payment read twice | **yes**; T115's and T114's request pins also catch it |
| The region names no address | 13: the sender's address is a line after the warning | **yes**; also AC1's exact lists |

## 3 · Per-case audit (canary excluded)

**12/13 from the harness, each on its own assertion, and 13/13 with the record.**

| Cases | Killed by |
|---|---|
| AC1 | rows 3, 4, 5, 8, 9 and 13 |
| AC2 | rows 2 and 3 |
| AC3 | rows 5, 8 and 9 |
| AC4 | row 6; the non-boolean flag also by row 10 |
| AC5 | rows 11 and 12 |
| AC6 | the unflagged own payment by row 7; the flagged one by rows 3-5 |
| AC7 | row 13 |

## 4 · Self-review

- The warning is the T121 value (row 9) and is announced (row 5).
- Only the own payment's flag counts (row 7).
- An unreadable payment adds nothing (row 6).
- No earlier pin changed (05).
