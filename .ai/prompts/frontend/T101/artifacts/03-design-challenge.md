<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T101 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T101 — Overpayment discrepancy (`tasks.md:196`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: extending the detail screen's discrepancy logic without breaking T100

T101 is a small, mirror-image addition to T100. It should show "Over by" when an invoice is OVERPAID and a single valid OVERPAID payment exists. The main risk is that generalising `shortfallOf` into `discrepancyOf` could introduce a regression in the underpaid path or accidentally allow both labels to appear. The brief is mostly sound, but a few edge cases and the T100 suite edit need sharper definition.

---

## 2 · Findings

### 2.1 · The `discrepancyOf` generalisation must preserve the underpaid path exactly

**Issue:** OQ-T101-1 proposes replacing `shortfallOf` with a single `discrepancyOf` that returns `{ kind: 'short' | 'over', paid, difference }`. This is clean, but the implementation must ensure that:
- `UNDERPAID` invoices only ever produce `kind: 'short'`.
- `OVERPAID` invoices only ever produce `kind: 'over'`.
- A mismatched payment (e.g., `OVERPAID`-marked payment on an `UNDERPAID` invoice) returns `null`.

**Severity:** Low-Medium — regression risk.

**Evidence:**
- OQ-T101-1: generalise `shortfallOf` into `discrepancyOf`.
- AC3: "The underpaid path is unchanged: T100's suite passes as it stands".
- AC4: "Never both: Short by and Over by cannot appear together".

**Recommended brief amendment:**
> Specify `discrepancyOf(invoice, payments)`:
> - Returns `null` if `payments.length !== 1` or the single payment's `amountDiscrepancy` does not match the invoice's `state` (`UNDERPAID` ↔ `UNDERPAID`, `OVERPAID` ↔ `OVERPAID`), or amount is null, or decimals mismatch, or the comparison direction is wrong (payment >= invoice for UNDERPAID, payment <= invoice for OVERPAID).
> - Returns `{ kind: 'short', paid, difference }` only for `UNDERPAID` with payment < invoice.
> - Returns `{ kind: 'over', paid, difference }` only for `OVERPAID` with payment > invoice.
> - Add tests for mismatched state+discrepancy (e.g., OVERPAID payment on UNDERPAID invoice) returning null.

---

### 2.2 · T100's edited case must not weaken its existing assertion

**Issue:** OQ-T101-2 says T100's OVERPAID-invoice case is edited to assert no Short by and also no Over by when the payment is not OVERPAID. The original case uses an UNDERPAID payment fixture. This is correct, but the brief should be explicit that the fixture stays UNDERPAID so the case remains a "no excess" case for both directions.

**Severity:** Low — test-maintenance clarity.

**Evidence:**
- OQ-T101-2: "T100's 'OVERPAID reads by its name, and shows no shortfall' case is edited: it still asserts no Short by, and now also asserts Over by is absent only when the payment is not OVERPAID. Its fixture (an UNDERPAID payment) keeps it a no-excess case".

**Recommended brief amendment:**
> Confirm in the brief that the T100 case fixture remains an UNDERPAID-marked payment on an OVERPAID invoice, and that the edit only adds an assertion that `invoice.overByLabel` is absent. No other T100 assertions are changed.

---

### 2.3 · AC2's "equal" case needs explicit testing for both directions

**Issue:** AC2 says no excess line when payment amount equals invoice amount. For `UNDERPAID`, this is already tested (payment == invoice → no Short by). For `OVERPAID`, a payment equal to invoice but marked `OVERPAID` should also show no excess line. The brief mentions "equal" in AC2 but does not explicitly say it must be tested for overpayment.

**Severity:** Low — coverage gap.

**Evidence:**
- AC2: "Otherwise no excess line and no guess: none, two, unmarked, UNDERPAID-marked, a null amount, other decimals, equal, less".
- AC1: overpayment requires "strictly greater".

**Recommended brief amendment:**
> Add an explicit T101 test case: an OVERPAID invoice with a single OVERPAID-marked payment whose amount equals the invoice amount renders no Paid/Over by lines (the invoice Amount is shown, but no discrepancy section).

---

### 2.4 · AC4 "Never both" is structural but should be explicitly tested

**Issue:** AC4 says Short by and Over by cannot appear together. Because the screen only computes one discrepancy based on invoice state, this is structurally impossible. However, a regression in `discrepancyOf` could theoretically allow both if the function ignores invoice state. A direct test strengthens the invariant.

**Severity:** Low — safety.

**Evidence:**
- AC4: "Never both: Short by and Over by cannot appear together".

**Recommended brief amendment:**
> Add a test that renders both an UNDERPAID and an OVERPAID invoice and asserts that each shows only its own discrepancy label, and that the other label is absent in each case. Optionally add a pathological case with a contradictory payment (OVERPAID-marked payment on UNDERPAID invoice) and assert no discrepancy label at all.

---

### 2.5 · The new catalogue key and amount labels need exact names

**Issue:** AC5 mentions copy from the catalogue. The brief lists only `invoice.overByLabel`. But the screen also needs a label/value pair for the paid amount and the over amount. The existing `invoice.paidLabel` can be reused, but the over amount needs either a value key or a combined label key.

**Severity:** Low — copy/localisation.

**Evidence:**
- Brief "Files to Modify": `i18n/catalogue.ts` (+1 key).
- AC1: shows "Paid" and "Over by".

**Recommended brief amendment:**
> State the exact keys:
> - Reuse `invoice.paidLabel` for "Paid".
> - Add `invoice.overByLabel` for "Over by".
> - The paid/over amounts are values, not catalogue keys (they are scaled digit strings), rendered inside `FieldListItem`.

---

### 2.6 · "Blocked on Q2" in the task statement conflicts with proceeding

**Issue:** The task statement says "Blocked on Q2." The brief says "Nothing blocks." As with T98–T100, the brief should explain why Q2 is resolved.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Overpayment discrepancy.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., MERCHANT role and payments contract are available). If unresolved, do not freeze the brief.

---

### 2.7 · The payments-failure line should not mention Over by specifically

**Issue:** T100 introduced `invoice.paymentsFailed` for when payments read fails but invoice loads. T101 reuses this. The line should be generic (e.g., "Payments could not be loaded.") and not mention shortfall or overpayment, since the failure hides both.

**Severity:** Low — copy consistency.

**Evidence:**
- T100 D4/D6: payments failure hides only the shortfall.
- T101 brief: reuses T100's screen.

**Recommended brief amendment:**
> Confirm that the existing `invoice.paymentsFailed` key is reused verbatim and is generic enough for both underpaid and overpaid contexts. If not, add a separate neutral key.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T101-1 | Generalise `shortfallOf` to `discrepancyOf` | Acceptable if state-matching rule is explicit. |
| OQ-T101-2 | Edit T100's OVERPAID-invoice case | Acceptable if fixture stays UNDERPAID. |
| OQ-T101-3 | No refund wording | Acceptable; no refund flow in spec. |

---

## 4 · Conclusion

T101 is a small, mirror-image task. The brief is directionally correct, but the `discrepancyOf` generalisation needs a clear state-matching rule to prevent regressions in T100 and to guarantee AC4. The T100 suite edit and the equal-amount edge case should also be explicit. Once those are clarified, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until finding 2.1 (`discrepancyOf` state-matching rule) is clarified. Findings 2.2–2.7 are lower priority but should be folded in if accepted.
