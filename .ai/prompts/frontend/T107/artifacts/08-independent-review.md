<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T107 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T107 — Reorg SEEN to WATCHING (`tasks.md:205`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` | **5 / 5 passed** |
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3628 / 3628 passed**, 91 files |
| `python3 -I .ai/prompts/frontend/T107/artifacts/07-mutation-harness.py` | **4 / 4 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3628 / 3628**, up by 5 tests from the T106 baseline of 3623, matching the new T107 suite.

## 2 · What the implementation does

T107 is a **test-only task**. No production code was added or changed. The implementation from T106 (`InvoiceDetailScreen.tsx`, `PaymentEntry`, `paymentState.ts`, `StepList`, catalogue) renders the SEEN → WATCHING case correctly.

The new suite `reorgSeenToWatchingShownTruthfully.test.tsx` adds WATCHING-specific claims:

- **AC1:** status is "Watching", only step 1 (WATCHING) is marked, and the moved-back line shows even though `confirmedAt` is null.
- **AC2:** the only `<time>` rendered is `reorgedAt`; the kept `seenAt` is not shown; SEEN and later steps carry no mark.
- **AC3:** the line rests on `reorgedAt` alone — even with both `seenAt` and `confirmedAt` null, the line still shows with `reorgedAt`.
- **AC4:** the `tasks.md` record is checked.

## 3 · Test manifest

The named suite contains **5 vitest tests** across **4 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 1 | Positive case: Watching status, only WATCHING marked, line present with null `confirmedAt`. |
| AC2 | 2 | Negative: all `<time>` elements have `dateTime === reorgedAt`; SEEN and later steps have no attributes. |
| AC3 | 1 | Independence: line shows with `seenAt` and `confirmedAt` both null. |
| AC4 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **4 / 4 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T107-1 | Canary: no moved-back line | Killed |
| TR-T107-2 | The kept `seenAt` is shown as a second time | Killed |
| TR-T107-3 | A kept `seenAt` marks SEEN, not WATCHING | Killed |
| TR-T107-4 | The line leans on `seenAt` | Killed |
| TR-T107-5 | The step after the current one is marked too | Killed |

## 5 · Notable implementation strengths

### 5.1 Test-only scope preserved

No production files were modified. T106's `PaymentEntry` already handled `reorgedAt` correctly for any state, including WATCHING.

### 5.2 Strong negative assertions

AC2 asserts that *every* `<time>` in the entry has `dateTime === reorgedAt`, not just the moved-back time. This prevents a regression where `seenAt` leaks into the UI.

### 5.3 SEEN and later steps explicitly unmarked

AC2 iterates steps from SEEN onward and asserts each has no attributes, preventing a regression where the prior SEEN state is marked as reached.

### 5.4 Independence from `confirmedAt`

AC3 removes both `seenAt` and `confirmedAt` and proves the line still renders from `reorgedAt` alone.

### 5.5 Live fixture duplicated and cited

The SEEN → WATCHING body is duplicated from T106 with a comment citing the capture context, keeping the named suite self-contained.

## 6 · Deviations from the frozen brief

None observed. The suite focuses on WATCHING-specific claims and does not restate T106's generic reorg cases.

## 7 · Conclusion

T107 is a focused, test-only task that correctly pins the SEEN → WATCHING reversal without duplicating T106. The implementation from T106 passes all WATCHING-specific claims. The whole suite is green at 3628 / 3628, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3628 / 3628 |
| **Harness (independent run)** | 4 / 4 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
