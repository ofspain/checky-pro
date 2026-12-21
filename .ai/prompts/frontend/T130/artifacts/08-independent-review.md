<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T130 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T130 — History amounts are strings (`tasks.md:240`; R36, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/historyAmountsAreDecimalStrings.test.tsx` | **17 / 17 passed** |
| `vitest run` (key invoice suites incl. T128, T129) | **283 / 283 passed** |
| `vitest run` (all suites) | **112 files, 3966 / 3966 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T130/artifacts/07-mutation-harness.py` | **13 / 13 regressions killed**, canary killed, no survivors, no broken, no disagreements |

## 2 · What the implementation does

T130 is a tests-only task (OQ-T130-1 a). It adds one suite that pins the invoice list's behavior for **every** row: each amount is scaled by its own token decimals, no numeric conversion touches any row, one bad amount fails the whole list, and export file amounts are left untouched.

### Production changes

- **None.** The suite only reads existing production code.

### Test changes

- **`frontend/src/features/invoices/historyAmountsAreDecimalStrings.test.tsx`** (new): 17 tests covering AC1–AC5.
- **No existing suites were modified.**

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Every row, in every state, scaled by its own token's decimals | 1 | Strong. 7-row list with decimals 0, 6, 8, 18, 255 and all six states; same digit string produces different displayed amounts. |
| AC2 | No row is converted to a number on the way | 2 | Strong. A sentinel proves the watch catches slices of any amount; the whole-list case asserts zero conversions during render. |
| AC3 | One bad amount fails the list, wherever it is | 12 | Very strong. 11 bad wire shapes (number, exponent, decimal, sign, spaces, empty, null, array, missing) each placed first, middle, and last; plus a control with three good rows. |
| AC4 | Export's amounts reach the file with the digits the server sent | 1 | Strong. Catches saved CSV blob and asserts it matches the server's text, including >2^53 and uint256-max amounts. |
| AC5 | `tasks.md` record | 1 | Structural check. |

**Total: 17 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **13 / 13 regular rows killed**, all own to T130.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Base units shown unchanged | TR-T130-1 | Killed |
| First row's decimals used for all | TR-T130-2 | Killed |
| HELD row shows no amount | TR-T130-3 | Killed |
| Rows past first converted | TR-T130-4, 5 | All killed |
| Only first / last row's amount checked | TR-T130-6, 7 | All killed (by AC3; also hit lint) |
| Bad row skipped, rest shown | TR-T130-8 | Killed |
| Number/array passes as text | TR-T130-9 | Killed |
| Spaces trimmed | TR-T130-10 | Killed |
| Empty amount passes | TR-T130-11 | Killed |
| Digits anywhere enough | TR-T130-12 | Killed |
| Missing/null amount reads as zero | TR-T130-13 | Killed |
| Long amounts in file converted | TR-T130-14 | Killed |

### 4.3 Notable rows

- **TR-T130-6 and TR-T130-7** (only first/last amount checked) are killed by AC3's bad-amount cases, not by AC1. The self-review notes this corrects an earlier assumption that AC1 would be the killer.
- **TR-T130-6 and TR-T130-7** also fail `lintRejectsHandWrittenBackendFetch`, a source-level check, but the primary kill is the behavior test.
- **TR-T130-14** is killed by both the T129 export suite and T130's AC4 export case, confirming the export file path preserves long digits.

## 5 · What the suite adds

Per the self-review, five mutants are killed only by this suite:

| Row | Mutant |
|---|---|
| TR-T130-3 | a held row shows no amount |
| TR-T130-6, 7 | only the first, or only the last, row's amount is checked |
| TR-T130-10 | spaces are trimmed |
| TR-T130-13 | a missing or null amount reads as zero |

The remaining eight rows are also caught by earlier suites (T98, T99, T128 list suites), so T130 acts as a second line of defense specifically for list-wide behavior.

## 6 · Notable implementation strengths

1. **Tests-only, no production risk.** The suite pins behavior without changing code.
2. **Multi-row AC1.** Uses the same digit string under five different decimals so the displayed amounts must differ per row.
3. **All six states in one list.** Proves the amount path is not bypassed by any state branch.
4. **Conversion watch covers every row.** The sentinel test proves the watch is not blind to non-first amounts.
5. **Raw JSON wire shapes.** AC3 constructs the response body as a string so unquoted numbers, exponents, and missing fields reach the reader exactly as the server might send them.
6. **Bad amount in every position.** Each bad shape is placed first, middle, and last among good rows.
7. **REACHED before absence.** Every failure case asserts the heading and list request before asserting no amounts appear.
8. **Control for AC3.** A separate test proves three good rows are listed, so the parameterized failures are not masking a broken fixture.
9. **Export file preserved.** AC4 catches the saved CSV blob and asserts byte-for-byte equality, including amounts past `Number.MAX_SAFE_INTEGER`.
10. **No existing suite modified.** The new tests stand alone.

## 7 · Notes and limitations

1. Under TR-T130-6 and TR-T130-7, some bad amounts crash the screen rather than producing a "failed" list; those cases still fail at the heading line, so the mutant is killed.
2. The two "control" cases (the watch sentinel and the all-good list) are not expected to fail under any regular row; only the canary fails them.
3. The live endpoint was not verified in this review.

## 8 · Conclusion

T130's test suite is focused and effective. It proves every invoice-list amount is scaled by its own decimals without numeric conversion, that a single bad amount fails the whole list from any position, and that export file amounts are untouched. The independent mutation harness killed every regression, and the whole suite remains at **3966 / 3966**.

**Recommended verdict: accept the tests for T130.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 3966 / 3966 |
| **Harness (independent run)** | 13 / 13 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
