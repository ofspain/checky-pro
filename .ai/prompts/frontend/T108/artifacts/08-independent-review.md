<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T108 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T108 — HELD from any state (`tasks.md:206`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/heldFromAnyStateShown.test.tsx` | **11 / 11 passed** |
| `vitest run src/features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` | **5 / 5 passed** |
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3639 / 3639 passed**, 92 files |
| `python3 -I .ai/prompts/frontend/T108/artifacts/07-mutation-harness.py` | **6 / 6 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3639 / 3639**, up by 11 tests from the T107 baseline of 3628, matching the new T108 suite.

## 2 · What the implementation does

T108 is a **test-only task**. No production code was added or changed. The implementation from T105/T106 renders HELD correctly:

- `PaymentEntry` treats HELD as not on the forward path (`step === null`), so no `StepList` renders.
- `STATUS_KEYS['HELD']` maps to `paymentState.held`, which reads "On hold".
- When `reorgedAt` is set, the moved-back line renders from T106.

The new suite `heldFromAnyStateShown.test.tsx` adds HELD-specific claims across predecessor states:

- **AC1-AC2:** Live FINALIZED → HELD and built HELD-after-SEEN/CONFIRMING/ATTESTED/reorg bodies all show "On hold", no step list, and exactly the expected labels.
- **AC3:** No entry text contains forward step names or the FINALIZED status line, and no receipt link renders even with `receiptUuid` set.
- **AC4:** The `tasks.md` record is checked.

## 3 · Test manifest

The named suite contains **11 vitest tests** across **4 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1-AC2 | 5 | Parametrised over live FINALIZED → HELD and four built predecessors; asserts status, exact labels, and no step list. |
| AC3 | 5 | Parametrised over the same five bodies; asserts no step names, no FINALIZED status line, and no link. |
| AC4 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **6 / 6 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T108-1 | Canary: no status text | Killed |
| TR-T108-2 | HELD gets the step list | Killed |
| TR-T108-3 | Finalized HELD reads as finalized | Killed |
| TR-T108-4 | A `receiptUuid` shows a receipt link | Killed |
| TR-T108-5 | Attested HELD shows the path at ATTESTED | Killed |
| TR-T108-6 | HELD short of finality shows the path at SEEN | Killed |
| TR-T108-7 | Reorged HELD hides the move back | Killed |

## 5 · Notable implementation strengths

### 5.1 Test-only scope preserved

No production files were modified. T105/T106 already rendered HELD correctly; T108 pins it across all predecessor evidence.

### 5.2 Comprehensive predecessor coverage

The suite covers HELD after FINALIZED (live), SEEN, CONFIRMING, ATTESTED, and a reorg. Each built body is labelled with why it is synthetic.

### 5.3 Strong negative assertions

AC3 scans each entry's text for every forward step name and the FINALIZED status line, and asserts no anchor element is present. This prevents a regression where predecessor evidence leaks into the UI.

### 5.4 Reorged HELD case reinforces T106

The reorged HELD body asserts labels are exactly "Status" + "Moved back", ensuring HELD does not suppress the historical reversal line.

### 5.5 No step list for HELD

Every case asserts `entry.querySelector('ol')` is null, confirming HELD is never treated as a forward-path state.

## 6 · Deviations from the frozen brief

None observed. The suite does not restate T105's minimal HELD case and focuses on predecessor evidence.

## 7 · Conclusion

T108 is a focused, test-only task that proves HELD renders correctly regardless of predecessor evidence. The implementation from T105/T106 passes all claims. The whole suite is green at 3639 / 3639, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **T107 suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3639 / 3639 |
| **Harness (independent run)** | 6 / 6 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
