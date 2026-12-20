<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T112 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 76th copy of the machinery (byte-identical to T111's). Its baseline is
3678/3678.

Rows 2-8 are the ways T114's receipt view could leak before ATTESTED:
- a receipt link or read, keyed on the field and not the state;
- the uuid shown as text or carried in an attribute;
- a link for a held, a finalized, or any not-yet-attested payment.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 8 | canary killed; **7/7 own killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: an edit to `Verifies` failed the case; restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**11/12 from the harness, 12/12 with the record.**
- Each non-violating state is killed by row 8, and FINALIZED also by row 7.
- Each violating state is killed by rows 2-5 and 8.
- HELD is killed by rows 6 and 8.

## 3 · Self-review

- No production change (D3).
- The rule is tested on the state, so a contract-violating `receiptUuid` before ATTESTED still yields no receipt. The
  matrix is 11, not Kimi's 12: a held payment with a receipt is T115's (04).
- Each case first asserts its status words (REACHED) and that the refresh ran: two invoice reads.
