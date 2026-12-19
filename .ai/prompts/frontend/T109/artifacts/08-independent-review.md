<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T109 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T109 — HELD never called pending (`tasks.md:207`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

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
| `python3 -I .ai/prompts/frontend/T109/artifacts/07-mutation-harness.py` | **4 / 4 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3643 / 3643**, up by 4 tests from the T108 baseline of 3639, matching the new T109 suite.

## 2 · What the implementation does

T109 is a **test-only task**. No production code was added or changed. The implementation from T105–T108 already renders HELD as "On hold" and FINALIZED as "Finalized, receipt pending". The new suite `heldNeverLabelledPending.test.tsx` adds whole-screen and catalogue invariants:

- **AC1:** For a HELD invoice with a HELD payment, "On hold" appears exactly twice (invoice state + payment status) and /pending/i appears nowhere in `document.body.textContent`.
- **AC1:** No attribute of any rendered element contains /pending/i.
- **AC2:** Among `invoice.*`, `invoices.*`, and `paymentState.*` catalogue keys, only `paymentState.finalizedStatus` matches /pending/i.
- **AC3:** The `tasks.md` record is checked.

## 3 · Test manifest

The named suite contains **4 vitest tests** across **3 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | Whole-screen text scan for /pending/i; attribute scan for /pending/i. |
| AC2 | 1 | Catalogue allowlist over `invoice.*`, `invoices.*`, `paymentState.*`. |
| AC3 | 1 | `tasks.md` record. |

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
| TR-T109-1 | Canary: no payment status text | Killed |
| TR-T109-2 | The payment's held word says pending | Killed |
| TR-T109-3 | The invoice's held word is "Pending" | Killed |
| TR-T109-4 | An accessible name says pending | Killed |
| TR-T109-5 | A hidden `title` on a held entry says pending | Killed |

## 5 · Notable implementation strengths

### 5.1 Test-only scope preserved

No production files were modified. The suite relies on existing rendering and catalogue copy.

### 5.2 Whole-screen /pending/i scan

AC1 asserts `document.body.textContent` does not match /pending/i, covering visible text across the entire detail screen.

### 5.3 Attribute scan covers accessible names

AC1 also iterates every rendered element's attributes and fails if any value matches /pending/i. This catches `aria-label`, `title`, or any future attribute that a screen reader might announce.

### 5.4 Catalogue allowlist is precise

AC2 restricts the scan to `invoice.*`, `invoices.*`, and `paymentState.*` and asserts the exact expected set. This prevents a future task from accidentally adding "pending" to HELD or other invoice/payment copy.

### 5.5 Live fixture duplicated and cited

The HELD invoice and payment bodies from T108 are duplicated with a comment citing the capture context.

### 5.6 Does not restate 00 §1 cases

The suite adds the whole-screen perspective and catalogue allowlist, not the per-surface assertions already covered elsewhere.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T109 is a focused, test-only task that proves HELD is never labelled "pending" anywhere on the screen or in the relevant catalogue keys. The implementation from T105–T108 passes all claims. The whole suite is green at 3643 / 3643, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 4 / 4 |
| **T108 suite** | 11 / 11 |
| **T107 suite** | 5 / 5 |
| **T106 suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3643 / 3643 |
| **Harness (independent run)** | 4 / 4 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
