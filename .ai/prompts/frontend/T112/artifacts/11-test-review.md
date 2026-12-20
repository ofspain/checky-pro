<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T112 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T112 — No receipt before attestation (`tasks.md:212`, R33, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptNotShownBeforeAttested.test.tsx` | **12 / 12 passed** |
| `vitest run` (all invoice suites) | **90 / 90 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3678 / 3678 passed**, 96 files |

## 2 · Test suite summary

The named suite is `receiptNotShownBeforeAttested.test.tsx`:

- **12 vitest tests** across **4 ACs** (AC1-AC4).
- **8 mutation-harness rows**: 1 canary, 7 killable.
- Phase 10 reports **7 / 7 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1-AC3 | No receipt request/link/uuid leakage for pre-ATTESTED states, at arrival and after refresh | 11 | Strong. Parametrised over 11 state/body combinations; each asserted at both moments; receipt request counted on fetch mock; link selector scoped to container; UUID scan covers text and all attributes. |
| AC4 | `tasks.md` record | 1 | Strong. Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No receipt" absence passes because payment never rendered | Each moment first asserts status words (REACHED). The canary kills all 11. |
| "After a refresh" passes because no refresh happened | Two invoice reads are asserted at the end. |
| "uuid nowhere" passes because body carries none | Check runs only when body carries one; the five violating cases do. Rows 4 and 5 kill them. |
| The link selector misses a link | Link anywhere in container is caught. Rows 2 and 6-8 use different hrefs; all killed. |
| The request count misses a receipt read | Count taken on fetch mock's pathname prefix. Row 3 sends through generated client and is caught. |

## 5 · Quality observations

### Strengths

1. **State-based guard, not field-based.** The expectation is driven by `state`, so a contract-violating `receiptUuid` before ATTESTED still yields no receipt UI.
2. **Arrival and refresh coverage.** Every case is run at mount and after one T110 poll cycle.
3. **Comprehensive leakage scan.** The `exposed` helper checks text plus every attribute value, catching hidden data.
4. **Receipt request counting.** Uses the actual `mockFetch` call list and checks for `/api/v1/receipts/` prefix.
5. **REACHED assertion.** Status text is asserted before negative scans, preventing vacuous passes.
6. **Copy cited, not restated.** Uses existing catalogue keys for status words.
7. **Clear fixture labels.** Built and contract-violating bodies are commented.
8. **Scope discipline.** HELD-with-receipt is excluded as T115's responsibility.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. The test only fakes `setInterval`/`clearInterval` and restores real timers in `afterEach`, avoiding cross-suite leaks.

## 6 · Conclusion

T112's test suite is precise, vacuity-free, and green. It guards R33 by proving no receipt is requested, linked, or leaked for any pre-ATTESTED state. The mutation harness kills every killable regression, and the whole suite remains at **3678 / 3678**.

**Recommended verdict: approve the tests for T112.**

---

| | |
|---|---|
| **Named suite** | 12 / 12 |
| **All invoice suites** | 90 / 90 |
| **Whole suite** | 3678 / 3678 |
| **Harness (Phase 10 reported)** | 7 / 7 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
