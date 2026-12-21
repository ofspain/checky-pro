<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T130 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T130 — History amounts are strings (`tasks.md:240`; R36, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/historyAmountsAreDecimalStrings.test.tsx` | **17 / 17 passed** |
| `vitest run` (key invoice suites incl. T128, T129) | **283 / 283 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3966 / 3966 passed**, 112 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/historyAmountsAreDecimalStrings.test.tsx`:

- **17 vitest tests** across **5 ACs**.
- **13 mutation-harness rows**: 1 canary, 12 regular (all own to T130).
- Phase 10 reports **13 / 13 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.
- The independent Phase 8 run also reported **13 / 13 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Every row, in every state, scaled by its own token's decimals | 1 | Strong. 7-row list with decimals 0, 6, 8, 18, 255 and all six states; same digit string produces different displayed amounts. |
| AC2 | No row is converted to a number on the way | 2 | Strong. Sentinel proves the watch catches slices of any amount; whole-list case asserts zero conversions during render. |
| AC3 | One bad amount fails the list, wherever it is | 12 | Very strong. 11 bad wire shapes placed first, middle, and last; plus a three-good-row control. |
| AC4 | Export's amounts reach the file with the digits the server sent | 1 | Strong. Catches saved CSV blob and asserts byte-for-byte equality, including >2^53 and uint256-max amounts. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC3 fails for the owner check (T128), not the amount | The control lists the same owner's rows; rows 9–13 each show a bad row once its own check is loosened. |
| The bad row is not what it claims | The case asserts the placeholder is gone; the first placeholder `HERE` was inside `ETHEREUM` and caught a real mistake. |
| AC1 compares the scaler with itself | The shown forms are written-out string literals, not `scaleBaseUnits` output. |
| AC2 watched nothing | Every amount is asserted rendered under the watch, and row 5 changes no output yet fails it. |
| AC4's file is empty or another | The whole CSV text is compared; row 14 alters two amounts. |

## 5 · Quality observations

### Strengths

1. **Tests-only, no production risk.** The suite pins behavior without changing code.
2. **Multi-row AC1 with literal expected values.** Same digits under five different decimals prove per-row scaling; expected strings are hard-coded, not computed.
3. **All six states in one list.** Proves the amount path is not bypassed by any state branch.
4. **Conversion watch covers every row.** The sentinel test proves the watch is not blind to non-first amounts; the whole-list case asserts zero conversions.
5. **Raw JSON wire shapes.** AC3 constructs the response body as a string so unquoted numbers, exponents, missing fields, etc., reach the reader exactly as sent.
6. **Bad amount in every position.** Each of 11 bad shapes is placed first, middle, and last among good rows.
7. **REACHED before absence.** Every failure case asserts the heading and the list request before asserting no amounts appear.
8. **Control for AC3.** A separate test proves three good rows are listed, so the parameterized failures are not masking a broken fixture.
9. **Export file preserved.** AC4 catches the saved CSV blob and asserts byte-for-byte equality, including amounts past `Number.MAX_SAFE_INTEGER`.
10. **Harness mutants killed only by this suite.** Five rows (3, 6/7, 10, 13) are killed only by T130, proving the suite adds new coverage.
11. **No existing suite modified.** The new tests stand alone.

### Minor notes

1. The watch sentinel and the all-good control are not expected to fail under regular rows; only the canary fails them.
2. Rows 6 and 7 kill primarily through AC3's bad-amount cases, not through AC1.
3. The live endpoint was not verified in this review.

## 6 · Conclusion

T130's test suite is focused and effective. It proves every invoice-list amount is scaled by its own decimals without numeric conversion, that a single bad amount fails the whole list from any position, and that export file amounts are untouched. The mutation harness killed every regression in both the self-review and the independent Phase 8 run, and the whole suite remains at **3966 / 3966**.

**Recommended verdict: approve the tests for T130.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 3966 / 3966 |
| **Harness (Phase 10 reported / Phase 8 independent)** | 13 / 13 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
