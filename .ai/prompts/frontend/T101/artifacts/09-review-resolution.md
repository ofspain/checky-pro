<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T101 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept** |
| **Owner items** | none new; OQ-T98-7 still open |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | 16 / 18 non-canary killed, 2 equivalent survivors, 0 broken, 0 disagreements | 19 rows: canary, 16 killed own, 12 and 13 survived as predicted | **Correct** (6.3's "including the canary" is muddled; the counts are right) |
| 1 | whole 3476 = T100's 3449 + 27 | T100 05 and 07 say 3449 | **Correct** |
| 6.2 | rows 12 and 13 are equivalent, with reasons | as 07 §2 | **Correct** |
| 2.4, 3 (AC3) | T100's OVERPAID case **was edited** to also assert no Over by | `git log 15233ceb^..HEAD -- underpaymentDiscrepancyShown.test.tsx` is **empty**. 04 §2.2 made OQ-T101-2 moot: under the mark rule that case passes unchanged | **Wrong** |
| 5 | "None observed"; the challenge's concern about editing T100's case was "addressed" | 05 §2 records none, so "none" is right **this time**. The concern was not addressed by an edit; it was withdrawn (04 §2.2) | **Correct count, wrong reason** |
| 6.1 | the row map (2-5 "Number/float; not shown; shortfall still shown; shown for UNDERPAID", 6-11, "14-19 forced to return a discrepancy") | 2 subtracts the wrong way, 3 labels it Short by, 4 drops the mark rule, 5 swaps the directions; 7 decimals, 8 two payments read as the first, 9 null amount, 10 Paid shows the invoice's amount, 11 T100's UNDERPAID-only gate; 18 is a silent failed payments read and 19 a key-name label | **Invented, an eighth task running** |
| 3 | AC split 8/11/2/2/4 over five ACs | measured from the verbose run: **AC1 8, AC2 15, AC4 2, AC5 2**. AC3 has no case in this suite: it is T100's suite passing as it stands. AC5 holds no catalogue-key or `AMOUNT_MODULES` case (the key is pinned in `screensRenderThroughDesignSystemPrimitivesOnly`, 05 §4) | **Invented** |
| 2.1, 2.2, 2.3, 4 | the rule, `amount.ts` unchanged, one new key, strengths, OQ-T101-3 | match the source and 01 | **Correct** |

## 2 · Resolution

No finding needs a production, test or harness change. The errors are in the review's description, not in the code.

## 3 · Totals

19 rows: 1 canary, **16 / 16 killable killed own**, 2 equivalent survivors (12, 13), 0 broken, **0
disagreements**. Per-case **26 / 27**. Named 27 / 27; T100's 89 / 89 unchanged; whole **3476 / 3476**, 85 files;
`tsc` 0; `oxlint` 0.
