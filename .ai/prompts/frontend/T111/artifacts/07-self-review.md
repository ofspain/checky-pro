<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T111 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 75th copy of the machinery (byte-identical to T110's). Its baseline is
3666/3666.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 10 | canary killed; **9/9 own killed**; no survivors, none broken, no disagreements |
| 2, measured alone with the T111 suite | 11 (a null `receiptUuid` read as a receipt), plus the `tasks.md` record | **both killed**. Row 11 failed 4 cases, the live-body case among them. The record was killed by editing `Verifies` in `tasks.md`, restored with `git checkout` |

**Totals:** 11 rows, 10/10 own killed, no survivors.

## 2 · Per-case audit (canary excluded)

- **Pass 1:** 10/12. Unreached: the live-body case (only the canary killed it) and the record.
- **After pass 2:** 12/12.

| Behaviour | Rows |
|---|---|
| the receipt decides | 2, 10, 11 |
| only for HELD | 3 |
| no reason word | 4 |
| no sender | 5 |
| reader | 6-8 |
| announcement | 9 |

## 3 · Self-review

- **D1 and D3.** `statusKey` is the one place HELD's words are chosen, for the entry and for T110's announcement
  alike.
- **D2.** `receiptUuid` follows `reorgedAt`'s rule.
- **D4, neutral.** No reason word appears in the entry's text or attributes. The blocked sender appears nowhere in
  the document.
- **D5.** Only the pins in T105, T108 and T110 changed that asserted a no-receipt HELD's exact words, and each
  change is commented.
