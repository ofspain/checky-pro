<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T133 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T133 — Zero-decimal token (`tasks.md:243`; R37) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx` | **22 / 22 passed** |
| `vitest run` (all suites) | **115 files, 4041 / 4041 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T133/artifacts/07-mutation-harness.py` | **12 / 12 regressions killed**, canary killed, no survivors, no broken, no disagreements |

## 2 · What the implementation does

T133 is a tests-only task (OQ-T133-1 a). It closes the measured hole from Phase 0 where a fraction of zeros typed past the token's decimals could be accepted silently. It also pins that zero-decimal amounts are shown whole on the list, detail, and receipt, and that the create form refuses fractional input for zero-decimal tokens.

### Production changes

- **None.** The suite only reads existing production code.

### Test changes

- **`frontend/src/features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx`** (new): 22 tests covering AC1–AC3.
- **No existing suites were modified.**

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Zero-decimal amount shown whole on every screen | 3 | Strong. One test each for list, detail (Amount, Paid, Short by), and receipt (decimals, Amount, base units). |
| AC2 | Typed amount for zero-decimal token is whole or refused | 18 | Very strong. Direct `toBaseUnits` positive and refusal cases; create-form refusal cases with REACHED invalid-field assertion; positive controls. |
| AC3 | `tasks.md` record | 1 | Structural check. |

**Total: 22 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **12 / 12 regular rows killed**, all own to T133.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Any fraction taken | TR-T133-1 | Killed |
| Fraction of zeros past decimals taken | TR-T133-2 | Killed (only by T133) |
| Fraction cut off instead of refused | TR-T133-3 | Killed |
| Trailing point taken | TR-T133-4 | Killed |
| Whole amount loses trailing zeros | TR-T133-5 | Killed |
| Whole amount gets `.0` | TR-T133-6 | Killed |
| Receipt hides decimals of 0 | TR-T133-7 | Killed |
| Form refuses 0 decimals | TR-T133-8 | Killed |
| Trailing zeros typed past decimals dropped | TR-T133-9 | Killed |
| Leading point taken | TR-T133-10 | Killed |
| Typed leading zeros kept | TR-T133-11 | Killed |
| Typed whole amount loses trailing zeros | TR-T133-12 | Killed |
| Typed fraction padded one place long | TR-T133-13 | Killed |

### 4.3 Notable rows

- **TR-T133-2** (fraction of zeros past the decimals is taken) is the Phase 0 hole and is killed **only by T133**. This is the primary evidence the task adds value.
- **TR-T133-9** (trailing zeros typed past decimals are dropped) corresponds to option (b) in OQ-T133-1. It fails because option (a) was frozen: `5.0` at 0 decimals must be refused, not silently normalized to `5`.
- Most other rows are also caught by existing suites (T104, T131, T132), so T133 provides focused zero-decimal reinforcement.

## 5 · What the suite adds

Per the self-review, one row is killed only by this suite:

| Row | Mutant |
|---|---|
| TR-T133-2 | a fraction of zeros past the decimals is taken |

The remaining eleven rows are caught by other suites as well, but T133 pins them specifically under the zero-decimal rule.

## 6 · Notable implementation strengths

1. **Closes the measured hole.** `5.0` and `5.00` at 0 decimals are refused by both direct `toBaseUnits` tests and the create form.
2. **Tests both the function and the form.** The direct cases cover the function; the form cases cover the UI path.
3. **REACHED before refusal assertions.** Every form refusal first asserts the form rendered and the amount field is the only invalid field.
4. **Positive controls.** The form asserts that `1200` at 0 decimals and `2.5` at 1 decimal are accepted and posted correctly.
5. **Includes `.5`.** The refusal set covers `.5` at 1 decimal, documenting that a leading point is refused.
6. **Includes `2.50` at 1 decimal.** Proves the rule applies past zero decimals too: fraction digits greater than token decimals are refused.
7. **Screens covered.** List, detail, and receipt each have a dedicated zero-decimal display test.
8. **Receipt asserts decimals label.** The receipt test checks the `tokenDecimals` field shows `0`.
9. **Tests-only, no production risk.** Pins behavior without changing code.
10. **No existing suite modified.** The suite stands alone.

## 7 · Notes and limitations

1. Row 9 (drop typed trailing zeros) fails because option (a) was frozen; it represents option (b), not a defect.
2. The live endpoint was not verified in this review.

## 8 · Conclusion

T133's test suite effectively closes the zero-decimal typing hole and pins whole-amount display across the list, detail, and receipt. The mutation harness killed every regression, and the whole suite remains at **4041 / 4041**.

**Recommended verdict: accept the tests for T133.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 4041 / 4041 |
| **Harness (independent run)** | 12 / 12 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
