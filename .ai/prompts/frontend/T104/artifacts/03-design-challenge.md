<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T104 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T104 — Invoice create via client (`tasks.md:199`, R31, L6) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a new form, a new primitive, and exact amount conversion without numeric coercion

T104 adds invoice creation to the SPA. It introduces a new `ChoiceField` primitive, a new screen/route, and the inverse of `scaleBaseUnits`: `toBaseUnits`. The biggest risks are the owner decision on the chain primitive, the exact decimal-to-base-unit algorithm, and the mapping of server validation errors to local field lines.

---

## 2 · Findings

### 2.1 · OQ-T104-1 (ChoiceField primitive) is an owner decision that affects scope

**Issue:** OQ-T104-1 proposes a new `ChoiceField` primitive (radio fieldset) for chain selection. The alternative is inferring chain from the pay-to address prefix. This is a UI/UX decision that changes whether a new design-system primitive is needed and how the form is tested.

**Severity:** Medium-High — scope/primitive decision.

**Evidence:**
- OQ-T104-1: "Chain: a new `ChoiceField` primitive ... Owner item at Phase 4."
- Brief "Files to Create": `app/ui/ChoiceField.tsx`.

**Recommended brief amendment:**
> Record the owner's explicit choice. If ChoiceField is chosen, add ACs for its markup (`fieldset`, `legend`, native radios), keyboard navigation, and render-site pin. If prefix inference is chosen, remove ChoiceField from scope and add ACs for chain inference and validation when the prefix is ambiguous.

---

### 2.2 · The `toBaseUnits` algorithm is underspecified

**Issue:** OQ-T104-2 says the merchant types a decimal amount and the SPA converts it to base units with string shifting. The brief gives only one example (`"2.5"`/6 → base unit string) and does not define edge cases: leading zeros, whole numbers, zero, too many fraction digits, multiple decimal points, negative numbers, empty string, or scientific notation.

**Severity:** High — precision/behaviour gap.

**Evidence:**
- OQ-T104-2: "The merchant types a decimal amount ('2.5') and the decimals; the SPA converts with a new `toBaseUnits(text, decimals)` in `amount.ts` (string shifting, L7)."
- AC3: "an amount that is not a positive decimal with no more fraction digits than the decimals ... sends nothing."

**Recommended brief amendment:**
> Define `toBaseUnits(text, decimals)` exactly:
> - Accept a string matching `^[0-9]+(\.[0-9]+)?$` with at least one non-zero digit overall, and at most `decimals` fraction digits.
> - Split on the single optional `.`; pad the fraction with trailing zeros to length `decimals`; concatenate whole part and padded fraction; strip leading zeros from the result ("0" stays "0").
> - Examples: `"2.5"`/6 → `"2500000"`; `"42"`/0 → `"42"`; `"0.000001"`/6 → `"1"`; `"1.500"`/2 → `"150"`; `"0"`/6 → `"0"`.
> - Refuse: blank, negative, multiple points, non-digit characters, fraction longer than `decimals`, and any value whose result would not match `^[0-9]+$`.

---

### 2.3 · Local validation rules need a clear mapping to fields

**Issue:** AC3 says local checks send nothing and "say which field". The brief does not specify the exact error messages or whether one submission can show multiple field errors simultaneously. It also does not say whether the generic "not created" line appears alongside field errors.

**Severity:** Medium — UX/test clarity.

**Evidence:**
- AC3: "a field that is blank, a decimals value that is not a whole number 0-255, an amount that is not a positive decimal ... or a reference over 140 characters sends nothing and says which field."
- AC4: "400 marks each field the server named and says the invoice was not created."

**Recommended brief amendment:**
> Define:
> - Each invalid field shows its own catalogue line (e.g., `invoices.chainRequired`, `invoices.tokenRequired`, `invoices.payToRequired`, `invoices.decimalsRequired`, `invoices.decimalsInvalid`, `invoices.amountRequired`, `invoices.amountInvalid`, `invoices.referenceTooLong`).
> - The form can show multiple field errors at once after a submit attempt.
> - The generic "not created" live-region line appears only for non-400 failures (403, 500, transport, non-200 2xx, invalid body), not for local validation errors.

---

### 2.4 · The 400 response must not show server text

**Issue:** The constraint says no server `title`, `detail`, or violation `message` is shown; field names from `violations` only select which of our own lines to show. This is correct for L11/catalogue-only strings, but the brief should make the mapping from violation field names to catalogue keys explicit.

**Severity:** Low-Medium — copy/localisation.

**Evidence:**
- Constraint: "No server `title`, `detail` or violation `message` is shown; field names from `violations` only select which of our own lines to show."
- `payments.yaml` Problem schema includes `violations` with `field` and `message`.

**Recommended brief amendment:**
> Add a mapping table:
> | Violation field | Catalogue key shown |
> |---|---|
> | `chain` | `invoices.chainInvalid` |
> | `tokenContractAddress` | `invoices.tokenInvalid` |
> | `tokenDecimals` | `invoices.decimalsInvalid` |
> | `amount` | `invoices.amountInvalid` |
> | `payToAddress` | `invoices.payToInvalid` |
> | `reference` | `invoices.referenceTooLong` |
> A 400 with no recognised violations shows the generic not-created line.

---

### 2.5 · One submission at a time needs a visible busy state

**Issue:** AC4 says "one submission at a time" and the constraint says a second submit while one is in flight sends nothing. The brief does not say what the user sees during submission. A live-region "Creating invoice..." line is consistent with prior tasks.

**Severity:** Low — UX/test clarity.

**Evidence:**
- Constraint: "One POST per submission; a second submit while one is in flight sends nothing."
- AC4: "one submission at a time."
- L11: live regions for async results.

**Recommended brief amendment:**
> Add an AC: while a submission is in flight, the submit action is disabled and a catalogue line `invoices.creating` is shown in the live region. A second submit during this time sends no request.

---

### 2.6 · The 201 landing behaviour needs a fallback

**Issue:** OQ-T104-4 says on 201 the SPA lands on `/app/invoices/<new id>` if `isInvoiceId` passes, else on the list. The brief should define what happens if the 201 body is missing `invoiceUuid` or has an invalid one.

**Severity:** Low — safety.

**Evidence:**
- OQ-T104-4: "On 201 the SPA lands on `/app/invoices/<new id>` when `isInvoiceId` passes, else on the list."
- `payments.yaml`: `InvoiceResponse` requires `invoiceUuid`.

**Recommended brief amendment:**
> Define: read `invoiceUuid` from the 201 body; if it passes `isInvoiceId`, navigate to `/app/invoices/<invoiceUuid>`; otherwise navigate to `/app/invoices`. Add a test for a 201 with a malformed/missing `invoiceUuid` landing on the list.

---

### 2.7 · Route ranking between `invoices/new` and `invoices/:id` must be explicit

**Issue:** OQ-T104-4 says the static `invoices/new` route ranks above `invoices/:id`. React Router's ranking does this by default for static vs dynamic segments, but the brief should require a test that `/app/invoices/new` opens the create form, not the detail screen for id "new".

**Severity:** Low — routing safety.

**Evidence:**
- OQ-T104-4: "The form is its own route, `invoices/new`, linked from the list; react-router ranks the static segment above `invoices/:id`."

**Recommended brief amendment:**
> Add a test navigating to `/app/invoices/new` and asserting the create form renders, not the detail screen's not-found/failed line.

---

### 2.8 · Reference 140-character limit counts UTF-16 units

**Issue:** OQ-T104-5 says the 140 limit counts UTF-16 units, as the server's Java `String` does. The brief should make this testable and define whether it is a local check or only server-enforced.

**Severity:** Low — precision.

**Evidence:**
- OQ-T104-5: "The 140 limit counts UTF-16 units, as the server's Java `String` does."
- AC3: "a reference over 140 characters sends nothing and says which field."

**Recommended brief amendment:**
> Define the local check as `reference.trim().length <= 140` (JavaScript `.length` counts UTF-16 code units, matching Java's `String.length()` for BMP characters). Add a test with a 141-character reference and a test with a 140-character reference that is valid.

---

### 2.9 · TRON's 503 is stack-level, not a form outage

**Issue:** OQ-T104-1 and OQ-T104-3 note that TRON locally answers 503, and a bad address/token also answers 503 (FU-T104-2). The generic failure line must not claim an outage. The brief has the line "The invoice was not created. Check the details and try again." but should explicitly require it for any non-400, non-201, non-401 failure.

**Severity:** Low — copy/UX.

**Evidence:**
- OQ-T104-3: "the failure line must not claim an outage: 'The invoice was not created. Check the details and try again.'"
- FU-T104-2: bad address or token → 503.

**Recommended brief amendment:**
> State that 403, 500, 503, transport failures, non-200 2xx, and invalid bodies all show the same catalogue line `invoices.createFailed` with text "The invoice was not created. Check the details and try again." and keep all typed values.

---

### 2.10 · The new screen must join `AMOUNT_MODULES`

**Issue:** AC6 says the new screen joins T99's `AMOUNT_MODULES`. Since the create screen names `amount` (the typed decimal) and uses `toBaseUnits`, it references an amount and must be on the allowlist.

**Severity:** Low — mechanics.

**Evidence:**
- AC6: "the new screen joins T99's `AMOUNT_MODULES`."
- Brief "Files to Modify": pins that count `AMOUNT_MODULES`.

**Recommended brief amendment:**
> Specify: add `features/invoices/InvoiceCreateScreen.tsx` to `AMOUNT_MODULES` with reason "builds the base-unit amount string from the typed decimal". If `toBaseUnits` is added to `amount.ts`, that module is already on the list.

---

### 2.11 · "Blocked on Q2" in the task statement conflicts with proceeding

**Issue:** The task statement says "Blocked on Q2." The brief says "Nothing blocks." As with T98–T103, the brief should explain why Q2 is resolved.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Invoice create via client.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., MERCHANT role and payments contract are available). If unresolved, do not freeze the brief.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T104-1 | Chain primitive choice | Needs owner confirmation at Phase 4. |
| OQ-T104-2 | `toBaseUnits` algorithm | Acceptable if fully specified. |
| OQ-T104-3 | Local checks and failure line | Acceptable if mapping is explicit. |
| OQ-T104-4 | Route and landing behaviour | Acceptable if ranking and fallback are tested. |
| OQ-T104-5 | Reference trimming/limit | Acceptable if UTF-16 rule is explicit. |
| OQ-T104-6 | No base-unit preview | Acceptable; no token registry. |

---

## 4 · Conclusion

T104 is the most complex invoice task so far, adding a form, a route, a primitive, and amount conversion. The brief is directionally correct, but OQ-T104-1 (ChoiceField) needs owner confirmation, and `toBaseUnits` needs a precise algorithm. The local validation mapping, busy state, and failure-line wording also need to be explicit. Once those are clarified, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until OQ-T104-1 is owner-resolved and findings 2.2 (toBaseUnits), 2.3 (validation mapping), and 2.5 (busy state) are clarified. Findings 2.4 and 2.6–2.11 are lower priority but should be folded in if accepted.
