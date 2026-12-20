<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T114 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 78th copy of the machinery (byte-identical to T113's). Its baseline is
3717/3717.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 18 | canary killed; **16/17**. Row 2 was killed **inherited**, by T112's suite: a link for any payment carrying a receipt is exactly what T112 guards. **Row 15 SURVIVED as an equivalent mutant**: dropping `Array.isArray` from the reader changes nothing, because an array has none of the fourteen string fields. **The redundant clause was removed from production**, with a comment, and the row is retired |
| 2 (`07-harness-run-pass2.txt`, via `07-mutation-harness-pass2-only.py`: the canary plus the new rows) | 18 new | **18/18 own killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

**Total: 34/35 regressions killed, with the retired equivalent mutant set apart.**

## 2 · Per-case audit (canary excluded)

**Pass 1 alone left 20 of the 35 cases unreached.** Most of them were the strict-reader rows: thirteen missing fields,
four mistypes, the 500, and the non-receipt 200. Pass 2 targeted each:
- one row per string field the reader could skip;
- the amount unchecked, and its type unchecked;
- the decimals' type and wholeness;
- a 500 read as not found;
- an array taken for its first element.

**34/35 from the harness, and 35/35 with the record.**

## 3 · Self-review

- T112's 12 cases pass unchanged. The link is ATTESTED-only (D2), and row 2 shows T112 kills the alternative.
- A 403 reads as a failure, not as not found (D3; row 11).
- No `Number` on the amount: `AMOUNT_MODULES` scans the screen.
- The field order is checked against the live body's own key order, not a recited list (row 4).
- The ten censuses grown in Phase 5 each name the new route, screen, call or module. None was loosened.
