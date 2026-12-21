<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T128 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T128 — History is merchant-scoped (`tasks.md:238`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/merchantSeesOnlyOwnHistory.test.tsx` | **18 / 18 passed** |
| `vitest run` (key invoice list suites) | **233 / 233 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3916 / 3916 passed**, 110 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/merchantSeesOnlyOwnHistory.test.tsx`:

- **18 vitest tests** across **5 ACs**.
- **13 mutation-harness rows**: 1 canary, 12 regular (one inherited through T30's token-decoder guard).
- Phase 10 reports **13 / 13 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Own rows show in server order | 1 | Strong. Three rows asserted in server order. |
| AC2 | Foreign/missing/malformed owner fails whole read; merchant ids not shown | 8 | Very strong. Parameterized over seven bad owners and three positions; also asserts ids never appear in DOM. |
| AC3 | Token `sub` unreadable lists nothing | 5 | Strong. Parameterized over five bad `sub` values, with both matching row and empty list. |
| AC4 | Second merchant in same tab; held response with swapped token refuses; same-merchant renewal is fine | 3 | Strong. Covers re-mount, late response after token swap, and same-merchant token refresh. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC2 passes because route sent visitor home | Asserts invoices heading and one list read first. |
| AC2 passes because foreign row malformed otherwise | With owner check removed (row 1), same rows are listed. |
| AC3 passes because row owner differs from bad `sub` | The row owner **is** that `sub`; rows 8 and 9 list it. |
| AC3's empty list passes for another reason | Row 6 shows `invoices.empty` instead. |
| AC4's late response passes because it never landed | Row 7 lists it. |
| The id check never ran on a list | Fails at line 192 when the id is shown (Phase 9). |

## 5 · Quality observations

### Strengths

1. **REACHED before every absence.** AC2 first asserts the invoices heading and that the list was requested before asserting failure.
2. **Parameterized failure cases.** AC2 runs 7 owner variants × 3 positions = 21 sub-cases in one test, all sharing the same refusal assertions.
3. **Strict equality test.** Row 3 kills any loose comparison (e.g., `==` or array coercion).
4. **Every-row checked.** Row 4 kills a mutant that only checks the first row.
5. **Timing cases for token swap.** AC4 holds the read response, changes the token, then releases the response; the list is refused because `currentSubject()` is read at response time.
6. **Same-merchant renewal case.** AC4's third case proves that refreshing the token with the same `sub` does not break the list.
7. **Merchant id privacy.** A dedicated case asserts neither merchant UUID appears in the DOM, refused or shown.
8. **Harness reaches other list suites.** Rows 10 and 12 fail in `invoiceListShowsStatesAndDecimalStringAmounts`, `invoiceAmountRenderedAsDecimalStringOnly`, `invoiceDetailOpensFromList`, and `expiredInvoiceShownAsExpired`, confirming the fixture updates are load-bearing.
9. **T30 guard updated.** The token-decoder guard now names `sub` as the one permitted extra claim in `auth/roles.ts`, and the inherited row 11 kills any other forbidden claim.
10. **No duplicated decoder.** The test suite does not add a second JWT decoder; it uses the production `currentSubject()` via the rendered screen.

### Minor notes

1. The 18 per-case count includes one case measured by hand in Phase 9 (the merchant-id DOM check).
2. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T128's test suite is comprehensive and vacuity-free. It validates merchant-scoped listing, strict owner matching, failure on any malformed or foreign row, token-subject handling, and second-merchant isolation. The mutation harness killed every regression, and the whole suite remains at **3916 / 3916**.

**Recommended verdict: approve the tests for T128.**

---

| | |
|---|---|
| **Named suite** | 18 / 18 |
| **Whole suite** | 3916 / 3916 |
| **Harness (Phase 10 reported)** | 13 / 13 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
