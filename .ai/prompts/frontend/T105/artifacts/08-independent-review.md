<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T105 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T105 — Forward path order (`tasks.md:202`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3610 / 3610 passed**, 89 files |
| `python3 -I .ai/prompts/frontend/T105/artifacts/07-mutation-harness.py` | **22 / 22 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3610 / 3610**, up by 23 tests from the T104 baseline of 3587, matching the new T105 suite.

## 2 · What the implementation does

### 2.1 `paymentState.ts`

- Defines `PAYMENT_STATES` and `FORWARD_PATH` as readonly tuples.
- Provides `isPaymentState(value)` guard, separate from invoice-state validation.
- Provides `STEP_KEYS` for the six path labels and `STATUS_KEYS` for the status line, with `FINALIZED` mapped to a distinct `paymentState.finalizedStatus` key.
- Comments cite `agents.md:73` and `payments.yaml` line numbers.

### 2.2 `InvoiceDetailScreen.tsx`

- Extends the `Payment` type with `paymentUuid` and `state: PaymentState`.
- `readPayments` rejects the whole read if any payment lacks a string `paymentUuid` or a valid `state`.
- Renders a payments section only when the invoice is loaded, payments loaded successfully, and at least one payment exists.
- Uses `EntryList` for the payments list and a new `PaymentEntry` component for each payment.

### 2.3 `PaymentEntry`

- Shows the status line via `FieldList`/`FieldListItem` with label "Status".
- For HELD or unknown/non-forward states, renders only the status line (no path).
- For forward states, renders a `StepList` with the six steps and the current index marked.

### 2.4 `StepList.tsx`

- New design-system primitive: an `<ol>` with `<li>` children.
- The current step carries `aria-current="step"` and `font-semibold` for visible marking.
- No other step receives any mark.

### 2.5 `catalogue.ts`

- Adds `invoice.paymentsLabel`, `invoice.paymentStateLabel`, `invoice.paymentStepsLabel`.
- Adds `paymentState` group with keys for all seven states; `finalizedStatus` is "Finalized, receipt pending"; `held` is "On hold".

## 3 · Test manifest

The named suite contains **22 vitest tests** across **4 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 7 | Each forward state renders in order with only the current step marked. |
| AC2 | 3 | ATTESTED does not mark earlier steps; FINALIZED shows "pending" and others do not; HELD shows no path. |
| AC3 | 6 | Two payments in server order; malformed payments fail the whole read; empty payments; no second request. |
| AC4 | 6 | Frozen-copy pin; no key leaks; `tasks.md` record; design-system primitive scan. |

## 4 · Harness review

### 4.1 Independent run result

- **22 / 22 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T105-1 | Canary: no payments section renders | Killed |
| TR-T105-2 | Path reversed | Killed |
| TR-T105-3 | SEEN/CONFIRMING swapped | Killed |
| TR-T105-4 | Option c: all prior steps marked | Killed |
| TR-T105-5 | Next step marked instead of current | Killed |
| TR-T105-6 | No step marked current | Killed |
| TR-T105-7 | Current step not visibly marked | Killed |
| TR-T105-8 | Path rendered as unordered list | Killed |
| TR-T105-9 | HELD shows path unmarked | Killed |
| TR-T105-10 | FINALIZED status uses bare step name | Killed |
| TR-T105-11 | HELD reads as pending | Killed |
| TR-T105-12 | Unknown state accepted | Killed |
| TR-T105-13 | Missing `paymentUuid` accepted | Killed |
| TR-T105-14 | Payment guard reads invoice states | Killed |
| TR-T105-15 | Guard is case-insensitive | Killed |
| TR-T105-16 | Only first payment shown | Killed |
| TR-T105-17 | Every entry shows first payment's state | Killed |
| TR-T105-18 | Steps render raw key names | Killed |
| TR-T105-19 | FINALIZED step says "receipt pending" | Killed |
| TR-T105-20 | Empty payments list shows empty section | Killed |
| TR-T105-21 | Status label reused as step list label | Killed |
| TR-T105-22 | A step name is not the frozen word | Killed |
| TR-T105-23 | Payments read twice | Killed |

## 5 · Notable implementation strengths

### 5.1 Separate payment-state validation

`isPaymentState` in its own module prevents accidental reuse of invoice-state guards, satisfying the D1 design challenge.

### 5.2 Only the current step is marked

The implementation chose option (a) from OQ-T105-1: only `state === current` is marked. This satisfies L8 by never claiming a payment passed through states the server did not attest.

### 5.3 Accessible ordered list

`StepList` renders a native `<ol>` with `aria-current="step"` on the active item. Screen readers announce both the ordered sequence and the current position.

### 5.4 Reader fails the whole read

A malformed payment (bad `state`, bad `paymentUuid`) causes `readPayments` to return `null`, showing `invoice.paymentsFailed` while keeping the invoice visible — T100's pattern.

### 5.5 No second request

The payments section consumes the existing `paymentsRead` state; no new API call is added.

### 5.6 HELD handled correctly

HELD shows only the status "On hold" and no path. The word "pending" appears nowhere for HELD.

## 6 · Deviations from the frozen brief

None observed. The implementation follows the brief, Phase 3 recommendations, and `agents.md:73-76`.

## 7 · Conclusion

T105's implementation correctly shows the payment forward path, marks only the current state, handles HELD and malformed payments, and introduces an accessible `StepList` primitive. The whole suite is green at 3610 / 3610, and the independent harness killed every regression with no survivors or disagreements.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 3610 / 3610 |
| **Harness (independent run)** | 22 / 22 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
