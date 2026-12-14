<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T100 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**; accepted. **Three repeats of errors 09 already corrected**, none touching the verdict:
- the AC split 12/18/24/20/15 (**measured 7/10/19/50/3**);
- "`AMOUNT_MODULES` gains `amount.ts`" (it was already listed in T98; only the screen joined);
- row 35's reclassification credited to "Phase 7/10" (it was **Phase 9**, `09-harness-run-row35.txt`).

## 1 · The task, clause by clause

> **100. Underpayment discrepancy.** An underpaid invoice shows the shortfall. Verifies `underpaymentDiscrepancyShown`.
> Cites R31. Blocked on Q2. — `tasks.md:195`

| Clause | Where it is met | Verdict |
|---|---|---|
| An underpaid invoice | `/app/invoices/:id` for MERCHANT; the invoice's state is UNDERPAID and exactly one payment says UNDERPAID (D3, 05 §2.1) | **MET** |
| Shows the shortfall | "Paid" and "Short by", exact by `BigInt`, scaled by the invoice's decimals; live fixture 2.5 − 1.000001 = 1.499999 | **MET** |
| R31: amounts as decimal strings | T99's scan now covers the screen; `baseUnitDifference` passes it | **MET** |
| "Blocked on Q2" | stale since `tasks.md:171-172` (2026-10-21) | **N/A** |
| Its named test | 89 cases | **MET** |

## 2 · What T100 hands on

- **T101** reuses the screen and `baseUnitDifference` with its operands swapped, for "Over by".
- **T103** owns only the list row's link to `/app/invoices/:id`.
- **T105+** reuse the payments read, which is fetched for every state.

## 3 · Owner items

**OQ-T100-1** is closed as frozen: the shortfall is on the detail screen. It was flagged at Phases 4, 7 and 9 with no
override. Showing it in the list as well stays additive.

**Carried:** OQ-T98-7, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1. **FU-T39-1 was reached by a real edit for the first time** (05 §2.2).

## 4 · Final gates

`tsc` 0, `oxlint` 0, **3449 / 3449**, 84 files. Harness 36 / 36, 0 disagreements.

## 5 · Verdict

**PASS.**
