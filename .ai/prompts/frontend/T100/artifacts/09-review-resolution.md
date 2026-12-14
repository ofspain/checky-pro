<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T100 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept** |
| **Owner items** | OQ-T100-1 (frozen as the detail screen, open to override); OQ-T98-7 still open |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | 36 / 39 non-canary killed, 3 equivalent survivors | 40 rows: canary, 36 killed own, 24/35/39 survived | **Correct** |
| 6.3 | Row 35 is a **formal disagreement**: the file still expects `own` | it did | **Correct, and acted on** (§2) |
| 6.2 | Row 24 is the invoice's 401, row 39 the payments' | the labels say the reverse: **24 is the payments read, 39 the invoice read** | **Wrong** (swapped) |
| 6.1 | the row map ("1-4 availability/route", "39-40 payments failure", …) | row 1 is the raw-base-unit canary; 2-23 the shortfall, reads and readers; 25-38 the per-case rows; 40 the null guard | **Invented, a seventh task running** |
| 3 | AC split 12/18/24/20/15 | measured from the verbose run: **7/10/19/50/3** | **Invented**. **My own 06 was also wrong**: it said AC1 8 and AC4 49. Corrected here |
| 2.5 | `amount.ts` was added to `AMOUNT_MODULES` | it was **already on the list** (T98); only its reason changed. The screen is the one added | **Wrong** |
| 5 | "None observed" | 05 §2 records **four**: D3 also requires the invoice to be UNDERPAID; the state table exported by name list (FU-T39-1); shared labels read from `invoices`; `isValidUuid` imported from `features/admin` | **Wrong, a fifth task running** |
| 4 | strengths | accurate | — |

## 2 · Resolution

**Row 35 is now `'survivor'`**, labelled EQUIVALENT with its reason. Re-run alone (`09-harness-run-row35.txt`):
baseline 0 / 3449, **survived, disagreements none**. No production or test change.

## 3 · Totals

40 rows: 1 canary, **36 / 36 killable killed own**, 3 equivalent survivors (24, 35, 39), 0 broken, **0
disagreements**. Per-case **85 / 89**. Named 89 / 89; whole **3449 / 3449**; `tsc` 0; `oxlint` 0.
