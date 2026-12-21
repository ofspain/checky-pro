<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T121 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T121 — Address-poisoning warning on payment (`tasks.md:225`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing a server-provided address-poisoning warning without inferring anything and without breaking existing entry pins

T121 adds a new boolean field to the payment reader and renders a warning on flagged payment entries. The challenge is choosing the warning's form and placement, validating the flag strictly, and updating the surrounding test pins without loosening them.

---

## 2 · Findings

### 2.1 · OQ-T121-1 should be locked to option (a): a `Text` warning at the top of the entry

**Issue:** Option (a) places the warning before the status using an existing `Text` primitive. Option (b) would make it a field-list item and change label-pin tests. Option (c) would introduce a new design-system primitive and require broader census updates.

**Severity:** High — scope/UX decision.

**Evidence:**
- OQ-T121-1: options (a), (b), (c); (a) proposed.
- AC2: "A flagged payment shows the warning, in every state that can carry the flag."
- Constraint: "The warning is inside its own payment's entry."

**Recommended brief amendment:**
> Lock option (a). In `PaymentEntry`, before the `FieldList`, conditionally render a `Text` element containing `t('invoice.addressPoisoningWarning')` when `addressPoisoningFlag === true`. The warning is not a live region; T110 already announces status changes. The `Text` primitive is already in the design-system census, so no primitive count changes.

---

### 2.2 · The payment reader must require `addressPoisoningFlag` as a boolean

**Issue:** AC1 says the flag is required and boolean; anything else fails the whole read. The field exists in current bodies (`false`) but is not yet parsed.

**Severity:** High — correctness.

**Evidence:**
- AC1: "`addressPoisoningFlag` is required and a boolean; anything else fails the whole read."

**Recommended brief amendment:**
> In `InvoiceDetailScreen.tsx`:
> - Add `addressPoisoningFlag: boolean` to the `Payment` type.
> - In `readPayments`, assert `typeof addressPoisoningFlag === 'boolean'`; otherwise return `null`.
> - Pass the flag to `PaymentEntry`.

---

### 2.3 · The warning must not name an address or claim fraud

**Issue:** AC4 says the warning names no address and says nothing the server did not. The proposed copy mentions "the sender's address closely resembles an address seen before" but does not give addresses or call the payment fraudulent.

**Severity:** Medium — compliance.

**Evidence:**
- AC4: "The warning names no address, and says nothing the server did not: neither which address it resembles nor that the payment is fraudulent."
- Crypto-service R17: "the flag means the payer address closely resembles a previously seen counterparty."

**Recommended brief amendment:**
> Add catalogue key `invoice.addressPoisoningWarning` with the exact proposed text. The test should scan the entry text for Ethereum-like or Tron-like address substrings (e.g., `0x...` or `T...`) and for words like "fraud", "fraudulent", "scam", and assert none appear. Also assert the warning text does not exceed the approved copy.

---

### 2.4 · Existing entry pins must be updated, not loosened

**Issue:** Adding a warning line changes the rendered entry. Tests that scan the entry's full text or assert exact child counts may fail. The brief says any pin an extra entry line breaks must be measured and fixed.

**Severity:** High — regression guard.

**Evidence:**
- Brief "Files to Modify": "any pin that an extra entry line breaks, measured by the whole-suite run, with none loosened."
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> Run the whole suite after implementation. For each failing test:
> - If the test scans entry text, add an assertion that the warning appears only for flagged entries.
> - If the test counts children, update the count for flagged states or make it conditional.
> - Record each change. Do not remove label checks or broaden selectors.

---

### 2.5 · The warning must be scoped to its own payment entry

**Issue:** AC5 requires that when two payments are shown, only the flagged one warns. A screen-level scan could false-pass if the warning appears anywhere.

**Severity:** Medium — correctness.

**Evidence:**
- AC5: "Two payments: only the flagged one warns."
- Constraint: "AC5 asserts which entry holds it, not that the screen has it."

**Recommended brief amendment:**
> Write a test with two payments in the same invoice: one flagged ATTESTED and one unflagged SEEN. Assert that the warning text is inside the ATTESTED entry's `li` and not inside the SEEN entry's `li`. Use per-entry text-content checks.

---

### 2.6 · Text nodes must be joined apart in word scans

**Issue:** The T120 lesson showed that `textContent` can fuse words across nodes and hide forbidden terms. Any scan for address-like strings or forbidden words should join text nodes with separators.

**Severity:** Medium — vacuity guard.

**Evidence:**
- Constraint: "Text nodes are joined apart in any word scan (the T120 lesson)."

**Recommended brief amendment:**
> Reuse or adapt the `undated` helper from T120: walk text nodes, remove `<time>` elements, and join with spaces. Use the result for all scans that look for addresses or forbidden words.

---

### 2.7 · REACHED before every absence

**Issue:** Tests that assert a warning is absent for unflagged payments must first assert the payment rendered with the expected status. Otherwise a missing entry would vacuously pass.

**Severity:** Medium — vacuity guard.

**Evidence:**
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> For each unflagged state, assert `statusText(container)` equals the expected status copy before asserting the warning is absent from that entry.

---

### 2.8 · No client-side address comparison

**Issue:** The flag comes from the server; the SPA must not compare addresses itself.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope / Out": "any client-side address comparison."
- Locked decision L8: "the server's values; nothing inferred."

**Recommended brief amendment:**
> State: the implementation reads only `addressPoisoningFlag`; it does not inspect `fromAddress`, `payToAddress`, or any other address field to decide whether to warn.

---

### 2.9 · The catalogue and key pin need the new key

**Issue:** A new warning requires a new catalogue key and an update to the design-system key pin.

**Severity:** Low — mechanics.

**Evidence:**
- Brief "Files to Modify": `i18n/catalogue.ts`, the key pin.

**Recommended brief amendment:**
> Add `invoice.addressPoisoningWarning` to `catalogue.ts` with the approved copy. Add the key to the invoice key list in `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`.

---

### 2.10 · Out-of-scope items must stay out

**Issue:** The receipt view (T122), the backend fix (FU-T121-1), and client-side address comparison are out of scope.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope / Out": receipt view (T122), FU-T121-1, client-side address comparison.

**Recommended brief amendment:**
> State: T121 does not render the warning on the receipt screen; that is T122. The flag is accepted as provided by the server; no work is done to raise it client-side.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T121-1 | The warning's form and words | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T121 is a moderate production-and-test task. The main design decision is the warning placement (option (a)). Once that is locked, the implementation is straightforward: add the boolean to the reader, render a conditional `Text` line, and update the affected test pins without loosening them. The biggest risk is missing an existing entry pin that breaks when the warning appears.

**Recommended verdict:** do not freeze the brief until OQ-T121-1 is owner-resolved and finding 2.4 (affected pins) is clarified. Findings 2.2, 2.3, 2.5, 2.6, 2.7, 2.8, 2.9, and 2.10 are lower priority but should be folded in if accepted.
