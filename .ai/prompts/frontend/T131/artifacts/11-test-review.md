<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T131 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T131 — Base-unit scaling (`tasks.md:241`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx` | **36 / 36 passed** |
| `vitest run` (key invoice suites incl. T128–T130) | **319 / 319 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **4002 / 4002 passed**, 113 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`:

- **36 vitest tests** across **5 ACs**.
- **15 mutation-harness rows**: 1 canary, 14 regular (all own to T131).
- Phase 10 reports **15 / 15 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.
- The independent Phase 8 run also reported **15 / 15 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Every display scales by its own token's decimals | 19 | Very strong. List row per decimals; detail underpaid/overpaid each parameterized over 0, 2, 6, 8, 18, 255 decimals; receipt parameterized over the same six decimals. |
| AC2 | Receipt's signed base units stay unscaled | 6 | Strong. Covered inside each receipt AC1 case; asserts `amountBaseUnitsLabel` equals raw digits. |
| AC3 | Scaler at its edges and round-trip | 14 | Strong. 9 edge cases plus 5 zero-normalization cases; each edge asserts `toBaseUnits(scaleBaseUnits(...))` round-trips. |
| AC4 | No amount rendered another way | 2 | Strong. Sentinel proves regex scan finds raw renders; production scan asserts exactly six known expressions. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC1 compares the scaler with itself | Shown forms are written-out literals; row 1 fails every one. |
| A display at a fixed 6 still passes at 6 | It does at 6, but the other five decimals fail rows 2–6. |
| The detail's Paid and difference read another payment's decimals | Payment carries invoice's decimals; mismatch shows no discrepancy (T100). |
| AC4 found nothing because its pattern is wrong | Sentinel works; row 14 (a correct self-shift) fails it. |
| The receipt case passes because the screen failed | The decimals field is asserted first. |

## 5 · Quality observations

### Strengths

1. **Tests-only, no production risk.** Pins behavior without changing code.
2. **Literal expected values.** Every displayed string is hard-coded; the scaler is never used to compute expectations.
3. **Closes both measured holes.** Detail Amount and Receipt Amount fixed-6 mutants fail at non-6 decimals.
4. **Covers contract extremes.** Decimals 0, 2, 6, 8, 18, and 255 are all exercised.
5. **Direct scaler edge cases.** Fewer/as many/one-more digits, leading/embedded/trailing zeros, all zeros, uint256-max, 27 decimals.
6. **Round-trip assertions.** Each scaler edge case asserts `toBaseUnits(scaleBaseUnits(amount, decimals), decimals) === amount`.
7. **Source scan with sentinel.** AC4 scans production TSX for amount-bearing renders and asserts only known `scaleBaseUnits` calls and the receipt's raw base units exist.
8. **Reuses live bodies.** Receipt and invoice fixtures are verbatim from T114/T100/T101.
9. **Harness proves added value.** Rows 3, 6, and 14 are killed only by T131.
10. **No existing suites modified.** The suite stands alone.

### Minor notes

1. AC4 is a text match, not an AST parse; an amount passed as a prop would escape. None does today.
2. Row 16 (zero-decimal trailing zeros) is primarily T133's subject.
3. The scan's sentinel and the all-good cases are controls, not expected to fail under regular rows.
4. The live endpoint was not verified.

## 6 · Conclusion

T131's test suite is thorough and closes the measured scaling holes. It validates every display site, the scaler's edges, and the render path. The mutation harness killed every regression in both the self-review and the independent Phase 8 run, and the whole suite remains at **4002 / 4002**.

**Recommended verdict: approve the tests for T131.**

---

| | |
|---|---|
| **Named suite** | 36 / 36 |
| **Whole suite** | 4002 / 4002 |
| **Harness (Phase 10 reported / Phase 8 independent)** | 15 / 15 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
