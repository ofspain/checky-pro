<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T103 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T103 — Invoice detail from list (`tasks.md:198`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceDetailOpensFromList.test.tsx` | **17 / 17 passed** |
| `vitest run src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` | **63 / 63 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3513 / 3513 passed**, 87 files |

The whole-suite count remains **3513 / 3513**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `invoiceDetailOpensFromList.test.tsx`:

- **17 vitest tests** across **5 ACs**.
- **13 mutation-harness rows**: 1 canary, 12 killable.
- Phase 8/10 harness result: **12 / 12 killable killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Each row has a link to its detail | 3 | Strong. Asserts one native `<a>` per row; correct href; route constant used; valid row has link, invalid rows do not. |
| AC2 | Selecting opens that invoice | 3 | Strong. Click and Enter tested; focus moves to link before activation; detail heading focused after navigation; detail reads only that id. |
| AC3 | Bad ids get no link | 8 | Strong. Six bad-id shapes; each asserts the row still renders and a valid sibling row still has its link. |
| AC4 | T98 list suite unchanged | 1 | Strong. Child order exactly `DL`, `A`; T98's 63 tests pass. |
| AC5 | Catalogue key; no key leaks; `tasks.md` | 2 | Strong. `invoices.viewLabel` used; import scan enforces shared check; no key leaks. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| "No link" passes because the row never rendered | Each bad-id case asserts the bad row's reference first, the read not failed, and the valid row's link beside it. |
| `linksIn(bad)` is `[]` because the selector is wrong | The same `linksIn` returns the good row's link in the same case and in AC1's cases. |
| The banner case now passes over the wrong set | `header a` must equal `[Invoices]` and `[Invoices, Admin]` exactly; empty set fails. |
| The focus assertion passes because focus was already there | `select()` asserts `activeElement` is the link after `focus()`, then the detail heading after navigation. |
| "That id only" passes because the detail never loaded | Asserts detail's reference, amount and Pay to for that invoice; row 7 (every link to first row) kills the second. |
| The import scan passes on a renamed copy | Requires exact import and forbids `isValidUuid` in both screens; row 13 kills it. |
| AC4's order case passes because there is no link | Requires children to be exactly `DL`, `A`; rows 9 and 10 kill it. |

## 5 · Quality observations

### Strengths

1. **Bad-id cases are anchored by sibling valid rows.** Each malformed-id test asserts both that the bad row has no link and that a valid row in the same list still has one, preventing false negatives.
2. **Navigation is tested for the correct invoice.** The suite asserts the detail screen's reference, amount, and Pay to match the selected invoice, not just any invoice.
3. **Shared-check scan prevents drift.** The test requires both screens to import `isInvoiceId` and forbids them from importing `isValidUuid` directly, enforcing a single source of truth.
4. **Focus and keyboard activation are explicitly tested.** `userEvent.focus()` and `userEvent.keyboard('{Enter}')` verify keyboard operability and focus management.
5. **DOM order is pinned.** AC4 asserts each row's children are exactly `DL` then `A`, preventing layout regressions that could affect accessibility.
6. **T98 suite remains green.** The list's existing tests pass, confirming the link addition is non-breaking.

### Minor notes (no action required)

1. No suite change was needed in Phase 10; the existing 17 cases cover all ACs.
2. The only case not killed by a production mutant is the `tasks.md` record, which is expected.

## 6 · Conclusion

T103's test suite is precise, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; there are no equivalent survivors; T98's suite remains intact; and the whole suite remains at **3513 / 3513**.

**Recommended verdict: approve the tests for T103.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **T98 suite** | 63 / 63 |
| **Whole suite** | 3513 / 3513 |
| **Harness** | 12 / 12 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
