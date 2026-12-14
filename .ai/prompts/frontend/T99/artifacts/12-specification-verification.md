<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T99 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**. **Every claim checks out**: 12 rows, 10 / 10 killable, row 9 legal, the `0.3` case
documented as unkillable, T98's `BigInt` ban removed in Phase 7, test-only. Nothing to correct.

## 1 · The task, clause by clause

> **99. Invoice amount is a decimal string.** The amount renders from the string as received and never as a JS
> number. Verifies `invoiceAmountRenderedAsDecimalStringOnly`. Cites R31, L7. — `tasks.md:194`

| Clause | Where it is met | Verdict |
|---|---|---|
| Renders from the string as received | AC1: twelve amounts from raw JSON bodies, including `2^256 - 1`, digit for digit; rows 2-6, 12 | **MET** |
| Never as a JS number | AC2 spies (row 8, output-neutral, killed by them alone); AC3 scan over all of `src`, reach pinned (row 10); AC4 numeric wire refused (row 7) | **MET** |
| L7: string or bigint shifting | `BigInt` allowed in T99's scan and, after Phase 7, in T98's (row 9 survives) | **MET** |
| Its named test | 26 cases | **MET** |

## 2 · What T99 hands on

The amount scan's reach list (`AMOUNT_MODULES`) is asserted equal to every production module naming an amount, so
T100 onward (discrepancies, payments, receipts, exports) must add their modules with a reason, and each is scanned.

## 3 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R31, L7 (amount as a decimal string) | T98's reader and scaler, unchanged | live: the wire always quotes an amount, even one created as an unquoted JSON number | AC1-AC5 ×26 |

## 4 · Carried

**OQ-T98-7 (owner)**, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 5 · Final gates

`tsc` 0, `oxlint` 0, **3360 / 3360**, 83 files.

## 6 · Verdict

**PASS.**
