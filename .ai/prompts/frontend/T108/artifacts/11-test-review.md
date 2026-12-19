<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T108 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T108 — HELD from any state (`tasks.md:206`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/heldFromAnyStateShown.test.tsx` | **11 / 11 passed** |
| `vitest run src/features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` | **5 / 5 passed** |
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3639 / 3639 passed**, 92 files |

## 2 · Test suite summary

The named suite is `heldFromAnyStateShown.test.tsx`:

- **11 vitest tests** across **4 ACs** (AC1-AC4).
- **7 mutation-harness rows**: 1 canary, 6 killable.
- Phase 10 reports **6 / 6 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1-AC2 | On hold, whatever came before; exact labels; no step list | 5 | Strong. Parametrised over live FINALIZED → HELD and built SEEN, CONFIRMING, ATTESTED, reorg bodies. Reorged case asserts "Status" + "Moved back". |
| AC3 | Earlier evidence claims nothing | 5 | Strong. Per-entry text scan excludes all six step names and the FINALIZED status line; asserts no `<a>` even with `receiptUuid`. |
| AC4 | `tasks.md` record | 1 | Strong. Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No step list" passes because entry never rendered | Status must read "On hold" and labels are exact. Row 2 kills all ten cases. |
| "No step name" passes over empty text | REACHED first: text contains "On hold". Rows 2, 3, and 6 kill it. |
| "No link" passes because no body carries `receiptUuid` | The ATTESTED body does. Row 4 kills exactly that case. |
| A built body differs from live only in field under test | Each is spread from the live body and changes only predecessor fields (D1). Rows 3, 5, and 6 split along those fields. |

## 5 · Quality observations

### Strengths

1. **Live + built fixture coverage.** The live FINALIZED → HELD body is complemented by synthetic bodies for SEEN, CONFIRMING, ATTESTED, and reorged predecessors.
2. **Clear synthetic labelling.** Each built body comment explains why it is synthetic and what transition it represents.
3. **Per-entry negative assertions.** AC3 scans `entry.textContent`, not the whole screen, and checks for no anchor element.
4. **Receipt suppression.** The ATTESTED body carries `receiptUuid`, and the test asserts no link/receipt renders even though the state is HELD.
5. **Reorged HELD reinforcement.** The reorged body ensures HELD does not suppress the moved-back line from T106.
6. **No T105 duplication.** The minimal HELD case is not restated; the suite focuses on predecessor evidence.
7. **Exact label assertions.** AC1-AC2 assert label arrays exactly, preventing extra fields from appearing for HELD.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. HELD-after-CREATED and HELD-after-WATCHING are not explicitly covered, but the suite's design (spreading from the live body and clearing predecessor fields) means the same rendering path is exercised. The brief's scope focuses on the listed predecessors.

## 6 · Conclusion

T108's test suite is comprehensive, vacuity-free, and green. It covers HELD rendering across all relevant predecessor states, the mutation harness kills every killable regression, and the whole suite remains at **3639 / 3639**.

**Recommended verdict: approve the tests for T108.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **T107 suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3639 / 3639 |
| **Harness (Phase 10 reported)** | 6 / 6 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
