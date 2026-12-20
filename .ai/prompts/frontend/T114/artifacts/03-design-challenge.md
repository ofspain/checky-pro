<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T114 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T114 — Receipt at attestation (`tasks.md:215`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding a receipt view that exposes signed values without inference, while keeping T112's pre-ATTESTED guard intact

T114 is the first task that adds a new route and screen since T104. It introduces a receipt reader, a MERCHANT-gated route, and a link from the ATTESTED payment entry. The design challenge is defining the exact receipt fields, the failure modes, and the link semantics so that T112's "no receipt before ATTESTED" invariant is preserved and the new screen does not over-fetch or leak the UUID.

---

## 2 · Findings

### 2.1 · OQ-T114-1 (which fields, and how) is the dominant scope decision

**Issue:** The brief proposes option (a): all 15 contract fields in signed order, with amount shown both scaled and in base units. Option (b) would hide some fields behind a toggle. The choice determines the screen layout, catalogue keys, and test surface.

**Severity:** High — scope/UX decision.

**Evidence:**
- OQ-T114-1: options (a) and (b); proposed (a).
- AC1: "shows every contract field in the signed order, labelled."
- `agents.md:75`: a verifiable receipt appears only from ATTESTED.

**Recommended brief amendment:**
> Lock option (a) and enumerate the 15 fields and their display treatment:
> | Field | Display |
> |---|---|
> | `amount` | scaled by `tokenDecimals` AND raw base-unit string |
> | `tokenDecimals` | integer |
> | `tokenContractAddress` | verbatim |
> | `chain` | verbatim |
> | `payToAddress` | verbatim |
> | `fromAddress` | verbatim |
> | `txHash` | verbatim |
> | `invoiceUuid` | verbatim |
> | `paymentUuid` | verbatim |
> | `receiptUuid` | verbatim |
> | `kmsKeyId` | verbatim |
> | `signature` | verbatim |
> | `previousReceiptHash` | verbatim |
> | `blockHash` | verbatim |
> | `attestedAt` / `createdAt` (whichever the contract names) | `Timestamp` |
> Add catalogue keys under `receipt.*` for each label.

---

### 2.2 · OQ-T114-2 (how to reach it) affects invoice-detail rendering

**Issue:** Option (a) proposes a "View receipt" link on the ATTESTED payment entry. This requires `PaymentEntry` to know the `receiptUuid` and render a link only when state is ATTESTED. Option (b) would render the receipt inline and change T110's refresh behaviour.

**Severity:** High — UX/scope decision.

**Evidence:**
- OQ-T114-2: options (a) and (b); proposed (a).
- AC2: "An ATTESTED payment's entry links to `receipts/{receiptUuid}`."
- Constraint: "T112's 12 cases stay green unchanged: the link renders only at ATTESTED."

**Recommended brief amendment:**
> Lock option (a): render a `TextLink` (or anchor) with `href={`${APP_BASENAME}/receipts/${payment.receiptUuid}`}` inside the ATTESTED payment entry, using catalogue key `invoice.viewReceipt`. No link for any other state. The link is the only place the `receiptUuid` appears on the detail screen.

---

### 2.3 · Receipt id validation must mirror invoice id validation

**Issue:** The constraint says "The id is checked before the request (a uuid shape), as `isInvoiceId` is." The receipt route parameter must be validated before calling the API.

**Severity:** Medium — correctness/security.

**Evidence:**
- Constraint: "The id is checked before the request (a uuid shape), as `isInvoiceId` is."
- `isInvoiceId` is in `features/invoices/invoiceId.ts`.

**Recommended brief amendment:**
> Reuse `isInvoiceId` for the receipt route parameter. If invalid, render the same "Receipt not found" state as a 404, and send no request. Name the route parameter `:id` to match `InvoiceDetailRoute` convention, or `:receiptId` if clearer.

---

### 2.4 · 404, forbidden, and malformed-id copy must be uniform

**Issue:** AC3 says a 404 reads "Receipt not found", the same for an unknown receipt and another merchant's, and never "forbidden". A malformed id reads the same and sends no request. Any other failure reads a neutral failure. This requires careful mapping of HTTP statuses to copy.

**Severity:** Medium — UX/security.

**Evidence:**
- AC3: "A 404 reads 'Receipt not found', the same for an unknown receipt and another merchant's, and never 'forbidden'. A malformed id reads the same and sends no request. Any other failure reads a neutral failure."

**Recommended brief amendment:**
> Define the status-to-copy mapping:
> - Invalid `:id` → "Receipt not found" (no request).
> - 404 → "Receipt not found".
> - 403 / 401 → handled by session boundary; if the screen sees 403, show "Receipt not found" (do not disclose existence).
> - 500 / network / invalid body → neutral failure line.
> Add catalogue keys: `receipt.notFound`, `receipt.failed`.

---

### 2.5 · The receipt reader must be strict

**Issue:** AC4 says a missing or mistyped required field fails the whole read, and no partial receipt is shown. The 15 fields from OQ-T114-1 should all be required, plus any the contract marks required.

**Severity:** Medium — correctness.

**Evidence:**
- AC4: "The reader is strict: a missing or mistyped required field fails the whole read, and no partial receipt is ever shown."

**Recommended brief amendment:**
> Define `readReceipt(data)` that validates every field's type and shape. If any required field is missing or mistyped, return `null` and render the failure state. Amount must be a digit string; `tokenDecimals` an integer 0-255; UUIDs strings; timestamps strings; hashes/signatures strings.

---

### 2.6 · Amount scaling must not use `Number`

**Issue:** R37 requires every amount shown as a decimal string scaled without `Number`. The receipt shows amount both scaled and raw.

**Severity:** Medium — locked rule compliance.

**Evidence:**
- R37: "every amount is shown as a decimal string, scaled without `Number`."
- Constraint: "No `Number` on the amount."

**Recommended brief amendment:**
> Use the existing `scaleBaseUnits(amount, tokenDecimals)` from `amount.ts` for the scaled display. Show the raw `amount` string as a separate verbatim field.

---

### 2.7 · MERCHANT gate must match invoice detail

**Issue:** AC5 says a role other than MERCHANT is sent home, as on the invoice detail. The new route needs the same role check.

**Severity:** Medium — authorization.

**Evidence:**
- AC5: "A role other than MERCHANT is sent home, as on the invoice detail."

**Recommended brief amendment:**
> Wrap `ReceiptRoute` with the same MERCHANT gate used by `InvoiceDetailRoute` (likely a `RequiredRole` wrapper or inline check). Non-MERCHANT sees no receipt UI and is redirected.

---

### 2.8 · No polling on the receipt screen

**Issue:** The constraint says "One request per visit. No polling on this screen." The `useEffect` in `ReceiptScreen` must not set up T110-style polling.

**Severity:** Low-Medium — scope guard.

**Evidence:**
- Constraint: "**One request per visit.** No polling on this screen."

**Recommended brief amendment:**
> Require the receipt screen's `useEffect` to fetch once on mount and clean up only the abort/current flag. Add a test that advances timers and asserts no second receipt request.

---

### 2.9 · The route must be wired in `routes.tsx`

**Issue:** L14 already declares `receipts/:id` but it has no element. T114 must attach `ReceiptRoute` to it.

**Severity:** Low — mechanics.

**Evidence:**
- Brief "Files to Modify": `app/routes.tsx` (one element line).
- Phase 1: "`receipts/:id` is already declared."

**Recommended brief amendment:**
> Add `element: <ReceiptRoute />` to the existing `receipts/:id` route in `appRoutes`. No new route constant is needed if the path is already declared.

---

### 2.10 · T112 cases must stay green without modification

**Issue:** T112 asserts no receipt link before ATTESTED. T114 must render the link only for ATTESTED. The existing T112 cases should not need changes.

**Severity:** Medium — regression guard.

**Evidence:**
- Constraint: "T112's 12 cases stay green unchanged: the link renders only at ATTESTED, and its `href` is the only place the uuid appears."

**Recommended brief amendment:**
> Confirm: `PaymentEntry` renders the "View receipt" link only when `state === 'ATTESTED'`. Run the full T112 suite after implementation; if any case fails, the link guard is wrong.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T114-1 | Which receipt fields to show and how | Owner decision at Phase 4; proposed option (a). |
| OQ-T114-2 | How a merchant reaches the receipt | Owner decision at Phase 4; proposed option (a). |
| OQ-T114-3 | Exact receipt API path and response shape | Implied by contract; should be confirmed. |
| OQ-T114-4 | Whether the MERCHANT gate redirects or renders a message | Needs clarification to match invoice detail. |

---

## 4 · Conclusion

T114 is the largest invoice-area task since T104, adding a new route, screen, reader, and link. The brief is sound if it locks options (a) for both open questions, enumerates the 15 receipt fields, defines the failure-copy mapping, and confirms the MERCHANT gate. The biggest risks are scope creep into signature verification (out of scope) and breaking T112's pre-ATTESTED guard.

**Recommended verdict:** do not freeze the brief until OQ-T114-1 and OQ-T114-2 are owner-resolved and findings 2.4 (failure copy), 2.5 (strict reader), and 2.7 (MERCHANT gate) are clarified. Findings 2.3, 2.6, 2.8, 2.9, and 2.10 are lower priority but should be folded in if accepted.
