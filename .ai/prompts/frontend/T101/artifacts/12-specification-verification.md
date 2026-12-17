<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T101 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**; accepted. **Three repeats of errors 09 already corrected**, none touching the verdict:
- the AC split 8/11/2/2/4 (**measured AC1 8, AC2 15, AC4 2, AC5 2**; AC3 is T100's suite, which has no case here);
- "T100's OVERPAID case asserts no Over by" (T100's suite is **not edited**; 04 §2.2 withdrew OQ-T101-2);
- "pass 2 added rows 16-18 for cases two checks guard" (pass 2 is rows **14-19**; 16 and 17 are the two-check
  rows, 18 is the silent failed payments read).

## 1 · The task, clause by clause

> **101. Overpayment discrepancy.** An overpaid invoice shows the excess. Verifies `overpaymentDiscrepancyShown`.
> Cites R31. Blocked on Q2. — `tasks.md:196`

| Clause | Where it is met | Verdict |
|---|---|---|
| An overpaid invoice | `/app/invoices/:id`; the invoice is OVERPAID and exactly one payment's mark equals that state (D1) | **MET** |
| Shows the excess | "Paid" and "Over by", exact by `BigInt` through T100's `baseUnitDifference`, scaled by the invoice's decimals; live fixture 1.5 − 1.0 = 0.5 | **MET** |
| Never beside a shortfall | the mark must equal the state, so one kind at most (AC4) | **MET** |
| R31: amounts as decimal strings | the screen is already on T99's `AMOUNT_MODULES` list | **MET** |
| "Blocked on Q2" | stale since `tasks.md:171-172` (2026-10-21) | **N/A** |
| Its named test | 27 cases; T100's 89 unchanged | **MET** |

## 2 · What T101 hands on

- **T102** (expired) and **T103** (list → detail) reuse the screen unchanged.
- No refund wording exists (OQ-T101-3); a later refund flow adds it.

## 3 · Owner items

None new. **Carried:** OQ-T98-7, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4,
OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates (rerun 2026-12-17)

`tsc` 0, `oxlint` 0, **3476 / 3476**, 85 files. Harness 16 / 16, 0 disagreements; per-case 26 / 27.

## 5 · Verdict

**PASS.**
