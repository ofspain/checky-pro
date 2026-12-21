<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T122 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T122 — Address-poisoning warning on receipt (`tasks.md:226`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: extending the receipt screen to show the payment's address-poisoning flag without touching the signed receipt fields

T122 adds the T121 warning to the receipt view. The warning comes from the payment read, not the receipt, and must be shown in the status region while the 16 signed fields remain untouched. The challenge is keeping the flag in the existing status state and deciding what happens when the payment read fails.

---

## 2 · Findings

### 2.1 · OQ-T122-1 must be locked to option (a): warning inside the `StatusRegion`, after the status line

**Issue:** The warning arrives with the payment read, which is later than the receipt read. Placing it inside the `StatusRegion` ensures it is announced. Option (b) would place it outside the region and risk being missed.

**Severity:** High — UX/accessibility decision.

**Evidence:**
- OQ-T122-1: options (a) and (b); (a) proposed.
- AC3: "Where (OQ-T122-1): inside the `StatusRegion`, after the status line, so it is announced."
- R55: "The same warning" — T121's copy, verbatim.

**Recommended brief amendment:**
> Lock option (a). Extend `StatusRead` in `ReceiptScreen.tsx` to carry the matched payment's `addressPoisoningFlag`. Render the warning as a second `Text` line inside `StatusRegion` after the status line when `flag === true`. For an unflagged payment, render only the status line.

---

### 2.2 · OQ-T122-2 must be locked to option (a): payment-read failure shows the existing failure line alone

**Issue:** If the payment list cannot be read, the receipt cannot know whether the payment was flagged. Option (a) shows only the existing neutral failure copy; option (b) would add new copy.

**Severity:** High — copy/scope decision.

**Evidence:**
- OQ-T122-2: options (a) and (b); (a) proposed.
- AC4: "When the payment cannot be read, no warning is claimed either way. The existing 'The payment status could not be loaded.' stands alone."
- Brief "Scope / Out": "new copy (the defaults need none)."

**Recommended brief amendment:**
> Lock option (a). When `status.kind === 'failed'`, render only `receipt.statusFailed`. Do not render the address-poisoning warning and do not add new failure copy.

---

### 2.3 · The `StatusRead` state must carry the flag

**Issue:** The brief says "keep the payment's flag in `ReceiptScreen`'s status state." The current `StatusRead` only knows the status line or failure. It needs to remember whether the matched payment was flagged.

**Severity:** High — mechanics.

**Evidence:**
- Brief "Scope / In": "keep the payment's flag in `ReceiptScreen`'s status state."
- AC1: "A flagged payment's receipt shows the warning ... for an ATTESTED and a HELD payment."

**Recommended brief amendment:**
> Change `StatusRead` from `{ kind: 'known'; line: string }` to `{ kind: 'known'; line: string; flagged: boolean }`. When reading the payments list, find the matching payment and set `flagged: payment.addressPoisoningFlag`. If the payment is missing or the read fails, use `{ kind: 'failed' }`.

---

### 2.4 · The warning must reuse the T121 catalogue value verbatim

**Issue:** R55 says "the same warning" — the T121 copy. No new catalogue key should be added.

**Severity:** Medium — copy consistency.

**Evidence:**
- AC1: "the T121 copy exactly, for an ATTESTED and a HELD payment."
- Constraint: "The warning is the catalogue's T121 value, never a copy of its words."
- Brief "Scope / Out": "new copy (the defaults need none)."

**Recommended brief amendment:**
> Use `t('invoice.addressPoisoningWarning')` in `ReceiptScreen.tsx`. In tests, import `en.invoice.addressPoisoningWarning` and assert the rendered warning equals it exactly.

---

### 2.5 · The 16 signed fields must remain unchanged

**Issue:** AC5 says the 16 signed fields are unchanged and the warning is not one of them. The warning lives in the status region, not the `FieldList`.

**Severity:** Medium — scope guard.

**Evidence:**
- AC5: "The 16 signed fields are unchanged, and the warning is not one of them."
- Locked decision: "The signed receipt is unchanged."

**Recommended brief amendment:**
> For every receipt test (flagged and unflagged), assert the field list contains exactly the 15 signed field labels plus the amount-base-units row (16 total), in the same order as T114. The warning must not appear as a `dt`.

---

### 2.6 · The warning must be scoped to the receipt's own payment

**Issue:** AC6 says when the invoice has two payments, only the receipt's own payment's flag counts. The receipt screen matches payments by `paymentUuid`; that matching must be tested.

**Severity:** Medium — correctness.

**Evidence:**
- AC6: "The flag is that payment's own. When the invoice has two payments, only the receipt's own payment's flag counts."

**Recommended brief amendment:**
> Add a test with two payments in the invoice's payments list:
> - Receipt's own payment unflagged, other payment flagged → no warning.
> - Receipt's own payment flagged, other payment unflagged → warning shown.

---

### 2.7 · REACHED before every absence

**Issue:** AC2 says an unflagged payment's receipt shows no warning. The constraint requires asserting the status line first so the test does not pass on a blank screen.

**Severity:** Medium — vacuity guard.

**Evidence:**
- AC2: "An unflagged payment's receipt shows none (the live receipt). REACHED: the status line first."
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> For the unflagged receipt case, assert the status line is present before asserting the warning text is absent.

---

### 2.8 · Text nodes must be joined apart in word scans

**Issue:** The T120 lesson applies: `textContent` can fuse labels and values, hiding forbidden words. AC4 may scan for address-like strings or fraud words.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "Text nodes are joined apart in any word scan."

**Recommended brief amendment:**
> Reuse the `words` helper from T121 or T120 for any scan that checks the warning copy, address values, or fraud words on the receipt screen.

---

### 2.9 · T114/T115 pins must remain intact

**Issue:** Adding a warning line in the status region could break existing tests that assert exact status-region content for flagged receipts. Since T114/T115 use unflagged bodies, they should not break, but the whole suite must verify this.

**Severity:** Low — regression guard.

**Evidence:**
- Brief "Files to Modify": "any T114/T115 pin that an extra region line breaks, measured, with none loosened."

**Recommended brief amendment:**
> Run the whole suite. If any T114/T115 test fails because of the new region line, update its expectation to account for the warning only when the body is flagged, and record the change. Do not loosen assertions for unflagged cases.

---

### 2.10 · No contract change

**Issue:** The receipt contract is unchanged; the warning is about the payment, not a receipt field.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope / Out": "any receipt-contract change."
- Locked decision: "The signed receipt is unchanged."

**Recommended brief amendment:**
> State: `ReceiptScreen.tsx` continues to read `GET /api/v1/receipts/{uuid}` once and `GET /api/v1/invoices/{uuid}/payments` once. No new API call or contract field is added.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T122-1 | Where the warning goes | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T122-2 | What to show when the payment cannot be read | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T122 is a small production extension of T121. The main decisions are the warning placement (inside `StatusRegion`) and the failure-state behavior (existing line alone). Once those are locked, the implementation is to extend `StatusRead` with the flag and render the T121 catalogue value conditionally. The 16 signed fields and existing T114/T115 pins should remain untouched.

**Recommended verdict:** do not freeze the brief until OQ-T122-1 and OQ-T122-2 are owner-resolved. Findings 2.3, 2.4, 2.5, 2.6, and 2.7 are important and should be folded in. Findings 2.8, 2.9, and 2.10 are lower priority but should be included if accepted.
