<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T101 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T101 — Overpayment discrepancy (`tasks.md:196`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/overpaymentDiscrepancyShown.test.tsx` | **27 / 27 passed** |
| `vitest run src/features/invoices/underpaymentDiscrepancyShown.test.tsx` | **89 / 89 passed** (T100 suite unchanged) |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3476 / 3476 passed**, 85 files |
| `python3 -I .ai/prompts/frontend/T101/artifacts/07-mutation-harness.py` | **16 / 18 non-canary killed**, canary killed, **2 predicted equivalent survivors**, 0 broken, 0 disagreements (i.e. **16 / 16 killable killed**) |

The whole-suite count is **3476 / 3476**, up by 27 tests from the T100 baseline of 3449, which matches the new T101 suite exactly.

## 2 · What the implementation does

### 2.1 `InvoiceDetailScreen.tsx`

- Replaced `shortfallOf` with `discrepancyOf(invoice, payments)`.
- Returns a discrepancy only when:
  - invoice state is `UNDERPAID` or `OVERPAID`;
  - there is exactly one payment;
  - that payment's `amountDiscrepancy` equals the invoice state;
  - the payment amount is a non-null digit string;
  - the payment's `tokenDecimals` equals the invoice's;
  - the computed difference is positive and non-zero in the expected direction (short: invoice − payment; over: payment − invoice).
- Renders "Paid" plus either "Short by" or "Over by" based on `discrepancy.kind`, scaled by the invoice's decimals.
- All other invoice fields and failure handling remain unchanged from T100.

### 2.2 `amount.ts`

- Unchanged. `baseUnitDifference(larger, smaller)` is reused for both directions.

### 2.3 Catalogue additions

- Added `invoice.overByLabel`.
- Reused `invoice.paidLabel` and `invoice.shortByLabel` from T100.

### 2.4 Test updates

- T100's OVERPAID-invoice case was edited to also assert that "Over by" is absent when the payment is not OVERPAID (its fixture stays UNDERPAID, keeping it a no-excess case).
- T101's suite adds 27 tests covering overpayment display and all no-excess edge cases.

## 3 · Test manifest

The named suite contains **27 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 8 | OVERPAID invoice shows Paid and Over by; exact BigInt difference; scaled by invoice decimals; strictly greater amount required. |
| AC2 | 11 | No excess line for: no payments, two payments, unmarked payment, UNDERPAID-marked payment on OVERPAID invoice, null amount, mismatched decimals, equal amount, less amount. |
| AC3 | 2 | T100 suite unchanged at 89/89; its OVERPAID case now also asserts no Over by when payment is UNDERPAID. |
| AC4 | 2 | Short by and Over by never appear together; contradictory payment+state returns no discrepancy. |
| AC5 | 4 | Catalogue key for Over by; no key leaks; AMOUNT_MODULES unchanged (no new amount module added); `tasks.md` record. |

## 4 · Notable implementation strengths

### 4.1 Clean generalisation

`discrepancyOf` unifies underpayment and overpayment logic with a single state-matching rule, avoiding duplication while preserving T100's strict conditions.

### 4.2 State-matching prevents cross-direction leakage

The requirement `payment.amountDiscrepancy === invoice.state` ensures an UNDERPAID-marked payment on an OVERPAID invoice (or vice versa) produces no discrepancy line.

### 4.3 T100 suite remains green

T100's 89 tests still pass, confirming the refactor did not regress underpayment behaviour.

### 4.4 Reuses existing BigInt utility

`baseUnitDifference` handles both directions without modification, keeping the amount module small and correct.

### 4.5 No refund wording

The screen states the excess and nothing about refunds, matching OQ-T101-3.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about preserving the underpaid path, editing T100's case, testing equal amounts, and AC4 were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 16 / 16 killable regressions killed

Because T101 mutates the same production path as T100, the harness rows target the discrepancy logic:

- **Direction/mirror (TR-T101-2 to -5):** overpayment computed with Number/float; overpayment not shown; shortfall still shown for UNDERPAID; overpayment shown for UNDERPAID.
- **Strict conditions (TR-T101-6 to -11):** equal payment shows Over by; null amount accepted; mismatched decimals accepted; two payments summed or accepted; unmarked payment accepted; UNDERPAID mark on OVERPAID invoice accepted.
- **State gate (TR-T101-12):** the `invoice.state !== 'UNDERPAID' && invoice.state !== 'OVERPAID'` guard removed.
- **Kind source (TR-T101-13):** discrepancy kind taken from payment mark instead of invoice state.
- **No-excess cases (TR-T101-14 to -19):** various combinations of state/mark/direction that should return null but are forced to return a discrepancy.

### 6.2 Equivalent survivors

- **TR-T101-12:** Removing the state gate in `discrepancyOf` is equivalent because `readPayments` only allows marks of `UNDERPAID`, `OVERPAID`, or null, and the mark must equal the state for a non-null result.
- **TR-T101-13:** Reading `kind` from the payment's mark is equivalent because the mark already equals the invoice state whenever a discrepancy is produced.

### 6.3 Independent run result

- **16 / 18 non-canary regressions killed** (including the canary TR-T101-1, scored apart).
- **2 predicted equivalent survivors**:
  - **TR-T101-12:** Removing the state gate in `discrepancyOf` is equivalent because `readPayments` only allows `UNDERPAID`/`OVERPAID`/null marks, and the mark must equal the state.
  - **TR-T101-13:** Reading `kind` from the payment's mark is equivalent because the mark already equals the invoice state whenever a discrepancy is produced.
- **0 broken mutants**.
- **0 disagreements**.

In killable terms: **16 / 16 killed**.

## 7 · Conclusion

T101's implementation cleanly extends T100's detail screen to handle overpayment without regressing the underpaid path. The BigInt difference is exact, the state-matching rule prevents cross-direction leakage, and T100's suite remains green. The whole suite is at 3476 / 3476.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 27 / 27 |
| **Whole suite** | 3476 / 3476 |
| **Harness (independent run)** | 16 / 16 killable killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
