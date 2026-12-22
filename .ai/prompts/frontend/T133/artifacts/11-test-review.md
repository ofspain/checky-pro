<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T133 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T133 — Zero-decimal token (`tasks.md:243`; R37) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **4041 / 4041 passed**, 115 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx`:

- **22 vitest tests** across **3 ACs**.
- **12 mutation-harness rows**: 1 canary, 11 regular (all own to T133).
- Phase 10 reports **12 / 12 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.
- The independent Phase 8 run also reported **12 / 12 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Zero-decimal amount shown whole on every screen | 3 | Strong. One test each for list, detail (Amount, Paid, Short by), and receipt (decimals, Amount, base units). |
| AC2 | Typed amount for zero-decimal token is whole or refused | 18 | Very strong. Direct `toBaseUnits` positive and refusal cases; create-form refusal cases with REACHED invalid-field assertion; positive controls. |
| AC3 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| A refusal passes because the form never submitted | The amount is the one field marked; row 8 (refuses decimals instead) fails these cases. |
| A refusal passes because the decimals were wrong | Controls send `1200` at 0 and `25` at 1 through the same driver. |
| AC1 passes on a value with no zeros to lose | Every amount ends in zeros; rows 5 and 12 fail them. |
| `.5` measures the pattern | `.5` is at 1 decimal, where only the pattern refuses it; row 10 fails it. |
| The direct cases repeat T104's | T104 has no zeros typed past the decimals; row 2 fails only this suite. |

## 5 · Quality observations

### Strengths

1. **Closes the measured hole.** `5.0` and `5.00` at 0 decimals are refused by direct `toBaseUnits` tests and the create form.
2. **Tests function and UI path.** Direct cases cover `toBaseUnits`; form cases cover the create-form validation and submit.
3. **REACHED before refusal assertions.** Every form refusal first asserts the form rendered and the amount field is the only invalid field.
4. **Positive controls.** The form asserts `1200` at 0 decimals and `2.5` at 1 decimal are accepted and posted as `1200` and `25`.
5. **Includes `.5`.** Refused at 1 decimal, documenting that a leading point is not accepted.
6. **Includes `2.50` at 1 decimal.** Proves the rule is not limited to zero decimals: fraction digits greater than token decimals are refused.
7. **Screens covered.** List, detail, and receipt each have a dedicated zero-decimal display test.
8. **Receipt asserts decimals label.** The receipt test checks the `tokenDecimals` field shows `0`.
9. **Harness proves added value.** Row 2 (fraction of zeros past decimals taken) is killed only by T133.
10. **Tests-only, no production risk.** Adds guards without changing code.
11. **No existing suites modified.** The suite stands alone.

### Minor notes

1. Row 9 (drop typed trailing zeros) represents option (b) and fails only because option (a) was frozen.
2. The live endpoint was not verified.

## 6 · Conclusion

T133's test suite is focused and effective. It closes the zero-decimal typing hole, pins whole-amount display across the list, detail, and receipt, and validates create-form refusal of fractional input. The mutation harness killed every regression in both the self-review and the independent Phase 8 run, and the whole suite remains at **4041 / 4041**.

**Recommended verdict: approve the tests for T133.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 4041 / 4041 |
| **Harness (Phase 10 reported / Phase 8 independent)** | 12 / 12 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
