<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T109 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T109 — HELD never called pending (`tasks.md:207`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/heldNeverLabelledPending.test.tsx` | **4 / 4 passed** |
| `vitest run src/features/invoices/heldFromAnyStateShown.test.tsx` | **11 / 11 passed** |
| `vitest run src/features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` | **5 / 5 passed** |
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3643 / 3643 passed**, 93 files |

## 2 · Test suite summary

The named suite is `heldNeverLabelledPending.test.tsx`:

- **4 vitest tests** across **3 ACs** (AC1-AC3).
- **5 mutation-harness rows**: 1 canary, 4 killable.
- Phase 10 reports **4 / 4 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Whole detail screen: "On hold" twice, no /pending/i in text or attributes | 2 | Strong. Counts "On hold" occurrences before scanning; iterates every element attribute for /pending/i. |
| AC2 | Catalogue allowlist | 1 | Strong. Restricted to `invoice.*`, `invoices.*`, `paymentState.*`; asserts exact expected set. |
| AC3 | `tasks.md` record | 1 | Strong. Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No pending in the text" passes on empty screen | "On hold" must occur exactly twice first. Rows 2 and 3 kill it. |
| "No attribute" passes when nothing has attributes | Payments list `aria-label` must be present first. Rows 4 and 5 kill it. |
| The allowlist passes because groups are empty or misnamed | It must find exactly `paymentState.finalizedStatus`. Rows 2, 3, and 4 kill it. |
| The scans miss a word written in the component | Row 5 (hidden `title`, no catalogue word) is killed by the attribute scan. |

## 5 · Quality observations

### Strengths

1. **Whole-screen negative scan.** The /pending/i check covers all visible text, not just the payment entry.
2. **Attribute scan covers screen readers.** Iterating every attribute catches `aria-label`, `title`, and any future accessible-name attribute.
3. **Catalogue allowlist.** Restricting the scan to invoice/payment-state groups and asserting the exact expected key prevents accidental future regressions.
4. **REACHED assertions.** "On hold" twice and the payments list `aria-label` ensure the screen rendered before the negative scans run.
5. **No duplication of 00 §1.** The suite adds the whole-screen and catalogue perspectives rather than restating per-surface cases.
6. **Live fixture duplicated and cited.** The HELD invoice and payment from T108 are self-contained in this suite.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. The attribute scan uses `document.body.querySelectorAll('*')`, which is comprehensive but could include elements outside the rendered app if the test environment leaks. In practice, the afterEach cleanup prevents this.

## 6 · Conclusion

T109's test suite is precise, vacuity-free, and green. It covers the absence of "pending" across the whole rendered screen and the relevant catalogue keys, the mutation harness kills every killable regression, and the whole suite remains at **3643 / 3643**.

**Recommended verdict: approve the tests for T109.**

---

| | |
|---|---|
| **Named suite** | 4 / 4 |
| **T108 suite** | 11 / 11 |
| **T107 suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3643 / 3643 |
| **Harness (Phase 10 reported)** | 4 / 4 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
