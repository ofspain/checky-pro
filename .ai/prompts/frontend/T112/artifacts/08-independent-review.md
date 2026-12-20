<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T112 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T112 — No receipt before attestation (`tasks.md:212`, R33, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptNotShownBeforeAttested.test.tsx` | **12 / 12 passed** |
| `vitest run` (all invoice suites) | **90 / 90 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3678 / 3678 passed**, 96 files |
| `python3 -I .ai/prompts/frontend/T112/artifacts/07-mutation-harness.py` | **7 / 7 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3678 / 3678**, up by 12 tests from the T111 baseline of 3666, matching the new T112 suite.

## 2 · What the implementation does

T112 is a **test-only task**. No production code was added or changed. The implementation from T105–T111 does not render receipts for any pre-ATTESTED state. The new suite `receiptNotShownBeforeAttested.test.tsx` guards R33:

- **AC1:** No request is made to `/api/v1/receipts/` for any pre-ATTESTED payment, at arrival or after one T110 refresh.
- **AC2:** No `a[href*="receipts/"]` exists in the rendered container, at arrival or after refresh.
- **AC3:** If a contract-violating body carries a `receiptUuid` before ATTESTED, that UUID appears in no text and no attribute, at arrival or after refresh.
- **AC4:** The `tasks.md` record is checked.

The test matrix covers 11 cases: CREATED (built), WATCHING (live reorg), SEEN (live), CONFIRMING (built), FINALIZED (live), each with a contract-violating `receiptUuid`, plus HELD before attestation (live, no receipt). HELD with a receipt is intentionally excluded as T115's scope.

## 3 · Test manifest

The named suite contains **12 vitest tests** across **4 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1-AC3 | 11 | Parametrised over 11 state/body combinations; each asserted at arrival and after one refresh; checks no receipt request, no receipt link, and no UUID leakage. |
| AC4 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **7 / 7 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T112-1 | Canary: no status words | Killed |
| TR-T112-2 | Receipt link whenever `receiptUuid` is present | Killed |
| TR-T112-3 | Receipt read whenever `receiptUuid` is present | Killed |
| TR-T112-4 | `receiptUuid` shown as text | Killed |
| TR-T112-5 | `receiptUuid` carried in an attribute | Killed |
| TR-T112-6 | Held-before-attestation payment links a receipt | Killed |
| TR-T112-7 | Finalized payment links its coming receipt | Killed |
| TR-T112-8 | Every not-yet-attested payment links a receipt | Killed |

## 5 · Notable implementation strengths

### 5.1 Test-only scope preserved

No production files were modified. The suite verifies the absence of receipt-rendering code.

### 5.2 State-based rule, not field-based

The test matrix uses the payment `state` to decide the expectation. Even when a contract-violating `receiptUuid` is injected, the test asserts no receipt UI appears. This correctly encodes R33: attestation is the gate, not the field.

### 5.3 Refresh coverage

Each case is asserted both at arrival and after one T110 poll cycle, using fake timers and `REFRESH_INTERVAL_MS`. This ensures the guard holds during live updates.

### 5.4 Comprehensive leakage scan

The `exposed` helper concatenates all text and all attribute values in the rendered container and asserts the injected UUID is absent. This catches hidden `data-*`, `aria-label`, `title`, etc.

### 5.5 REACHED assertion

Each case first asserts the payment status text rendered, preventing vacuous passes.

### 5.6 Existing copy cited, not restated

The test uses `en.paymentState.created`, `en.paymentState.finalizedStatus`, `en.paymentState.heldNoReceipt`, etc., rather than hardcoding strings.

### 5.7 Built bodies labelled

CREATED and CONFIRMING bodies are commented as built because they cannot be produced live (FU-T105-1). Contract-violating variants are also labelled.

## 6 · Deviations from the frozen brief

None observed. The implementation correctly chose not to render receipts before ATTESTED.

## 7 · Conclusion

T112 is a focused, test-only guard that proves no receipt is shown before attestation. The implementation from T105–T111 passes all claims. The whole suite is green at 3678 / 3678, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 12 / 12 |
| **All invoice suites** | 90 / 90 |
| **Whole suite** | 3678 / 3678 |
| **Harness (independent run)** | 7 / 7 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
