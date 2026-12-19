<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T107 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T107 — Reorg SEEN to WATCHING (`tasks.md:205`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` | **5 / 5 passed** |
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3628 / 3628 passed**, 91 files |

## 2 · Test suite summary

The named suite is `reorgSeenToWatchingShownTruthfully.test.tsx`:

- **5 vitest tests** across **4 ACs** (AC1-AC4).
- **5 mutation-harness rows**: 1 canary, 4 killable.
- Phase 10 reports **4 / 4 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Status Watching, only WATCHING marked, line shown with null `confirmedAt` | 1 | Strong. Asserts status text, exact marked step, and line presence. |
| AC2 | `seenAt` not rendered; SEEN and later steps unmarked | 2 | Strong. Queries all `<time>` elements and asserts only `reorgedAt`; iterates steps from SEEN onward and asserts no attributes. |
| AC3 | Line rests on `reorgedAt` alone | 1 | Strong. Removes both `seenAt` and `confirmedAt` and asserts the line still shows with `reorgedAt`. |
| AC4 | `tasks.md` record | 1 | Strong. Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "seenAt never rendered" passes because fixture has no `seenAt` | Case first asserts the body's `seenAt` is present. Row 2 kills it. |
| "No later mark" passes over empty list | Asserts all six step texts rendered first. Rows 3 and 5 kill it. |
| "Not gated on `confirmedAt`" passes because fixture already has one | AC1 asserts `confirmedAt` is null as sent; AC3 nulls both `seenAt` and `confirmedAt`. Row 4 kills it. |
| The time list passes when no line renders | AC1 and AC3 assert the line is present. The canary kills all three. |

## 5 · Quality observations

### Strengths

1. **Focused, non-duplicative scope.** The suite does not restate T106's generic reorg assertions; it adds only WATCHING-specific claims.
2. **Live fixture duplicated and cited.** The captured body is self-contained in the named suite with a comment pointing to T106 as the source.
3. **Strong negative assertions.** AC2 actively proves `seenAt` is not rendered rather than merely not looking for it.
4. **Step-level marking check.** AC2 verifies SEEN and every later step carry no mark, preventing a "previously reached" UI regression.
5. **Independence from `confirmedAt`.** AC3 strips both `seenAt` and `confirmedAt`, proving the line is purely `reorgedAt`-driven.
6. **No production code change needed.** The suite passed against T106's implementation, validating the prior design.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read and was measured by hand; it passed.

## 6 · Conclusion

T107's test suite is narrow, precise, and vacuity-free. It covers every WATCHING-specific acceptance criterion without duplicating T106, the mutation harness kills every killable regression, and the whole suite remains at **3628 / 3628**.

**Recommended verdict: approve the tests for T107.**

---

| | |
|---|---|
| **Named suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3628 / 3628 |
| **Harness (Phase 10 reported)** | 4 / 4 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
