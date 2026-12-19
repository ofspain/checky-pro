<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T110 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 74th copy of the machinery (byte-identical to T109's). Its baseline is
3654/3654.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 14 | canary killed; **13/13 own killed**; no survivors, none broken, no disagreements |
| 2, measured alone with the T110 suite | 15 (payments applied only when their count changes), plus the `tasks.md` record | **both killed**. Row 15 is killed by 9 cases, including the reorg case. The record was checked by editing `Verifies` in `tasks.md`, restored with `git checkout` |

**Totals:** 15 rows, 14/14 own killed, no survivors.

## 2 · Per-case audit (canary excluded)

**Pass 1: 9/11.** Unreached: the reorg case (only the canary killed it) and the record.

**After pass 2: 11/11.** Each rule has its own row:

| Rule | Rows |
|---|---|
| stale cycle | 2 |
| failed refresh keeps the view | 3-4 |
| invoice follows | 5 |
| hidden | 6-7 |
| unmount | 8-9 |
| arrival not announced | 10 |
| only changes announced | 11, 13 |
| line kept | 12 |
| focus | 14 |

## 3 · Self-review

- **D1:** one interval, while visible. A visible document re-reads at once. Unmount stops the interval and removes
  the listener.
- **D2:** cycle-numbered; a late older answer is dropped (row 2).
- **D3:** the first read's rules are unchanged; T100-T109 stay green unedited. Refreshes fail quietly.
- **D4:** announcement on change only, one line per changed or new payment; the invoice's state is not announced.
- **D5:** no `focus()` outside arrival.
- **The timer allowlist (05)** caught the new interval on the first run. It now carries a justified row, and its
  "three modules" title is corrected.
