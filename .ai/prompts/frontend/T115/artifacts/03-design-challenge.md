<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T115 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T115 — Hold after attested reorg (`tasks.md:216`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing a payment's current state on the receipt view without inferring it, while keeping the receipt's signed record intact

T115 extends the receipt screen to read the payment's current state after the receipt has loaded, and to reflect a post-attestation HELD state. It also allows a HELD payment that already has a receipt to link it from the invoice detail. The challenge is sequencing the two reads, choosing the right status copy, and updating the surrounding census pins without weakening T112 or T114.

---

## 2 · Findings

### 2.1 · OQ-T115-1 must be locked to option (a): a second read from the receipt's invoice payments

**Issue:** The receipt response carries no payment state, so the receipt view must fetch `GET /api/v1/invoices/{invoiceUuid}/payments` and match the payment by `paymentUuid`. The brief proposes option (a); it should be locked.

**Severity:** High — drives screen logic and request ordering.

**Evidence:**
- AC2: "It is read from `GET /api/v1/invoices/{receipt.invoiceUuid}/payments` and matched on `paymentUuid`."
- Constraint: "Reads: still one of each, with no timer (T114 D5). The payments read starts only after the receipt has loaded, because it needs `invoiceUuid`."

**Recommended brief amendment:**
> Lock option (a). Define the flow:
> 1. `ReceiptScreen` fetches the receipt as today.
> 2. Only after a valid receipt is loaded, fetch the invoice's payments list.
> 3. Match the payment whose `paymentUuid` equals `receipt.paymentUuid`.
> 4. Derive the status line from `statusKey(payment.state, payment.receiptUuid)`.
> 5. If the payments read fails or the matching payment is missing, show a neutral copy and keep the receipt visible.

---

### 2.2 · The payments read must not fire if the receipt is not found, malformed, or failed

**Issue:** The payments read depends on `invoiceUuid` and `paymentUuid` from a valid receipt. If the receipt read returns 404, 500, or an invalid body, no payments request should be sent.

**Severity:** Medium — correctness/scope.

**Evidence:**
- Constraint: "The payments read starts only after the receipt has loaded."
- AC3: a 404 on the payments read is a neutral failure; it never reads as not found because the receipt was found. This wording presumes the receipt was found.

**Recommended brief amendment:**
> State explicitly: `createPaymentsApi(...).GET('/api/v1/invoices/{invoiceUuid}/payments', ...)` is called only inside the branch where `read.kind === 'loaded'`. A `notFound` or `failed` receipt state must leave the payments request unmade.

---

### 2.3 · OQ-T115-2 must be locked to option (a): HELD with a receipt links it like ATTESTED

**Issue:** The invoice detail currently links the receipt only for ATTESTED. T115 must also link for HELD when `receiptUuid` is present, while preserving T112's "no link before attestation" rule.

**Severity:** High — UX/scope.

**Evidence:**
- AC3: "HELD with a `receiptUuid` links like ATTESTED. T112 still holds: no link before attestation, and a pre-attestation hold has no receipt to link."
- Constraint: "T112's 12 cases stay green unchanged."

**Recommended brief amendment:**
> Lock option (a). Change the link condition in `InvoiceDetailScreen.tsx` from `state === 'ATTESTED' && receiptUuid !== null` to `(state === 'ATTESTED' || state === 'HELD') && receiptUuid !== null`. The `statusKey` already returns `paymentState.held` for HELD with a receipt, so the entry's status line stays correct.

---

### 2.4 · The receipt status line needs a label and uses existing `statusKey` output

**Issue:** AC1 says the status line shows "On hold" or "Attested". The words come from `statusKey`, but the screen still needs a label for the field (e.g., "Status"). The brief should decide whether to reuse `invoice.paymentStateLabel` or introduce a receipt-specific label.

**Severity:** Low-Medium — copy consistency.

**Evidence:**
- Constraint: "The status line's words come from `statusKey`."
- AC1: "a status line, 'On hold' (`paymentState.held`), shows alongside them."

**Recommended brief amendment:**
> For the status line, use a `FieldListItem` with label `t('invoice.paymentStateLabel')` (already used on the invoice detail) and value `t(statusKey(state, receiptUuid))`. If a receipt-specific label is preferred, add `receipt.paymentStateLabel` to the catalogue and the key pin.

---

### 2.5 · A missing or failed payments read must show neutral copy, never "Attested"

**Issue:** AC2 says if the payments read fails or the payment is missing, the receipt still shows with a neutral line. It must not silently show "Attested" or disappear.

**Severity:** Medium — correctness.

**Evidence:**
- AC2: "If that read fails or the payment is missing, the receipt still shows, with a neutral 'The payment status could not be loaded.' It is never 'Attested', and never silent."
- Constraint: "A 404 on the payments read reads the neutral line. It never reads as not found, because the receipt was found."

**Recommended brief amendment:**
> Add catalogue key `receipt.statusFailed` with text "The payment status could not be loaded." When the payments call rejects, returns non-200, or the matching `paymentUuid` is absent, render this copy in the status region and keep the 15 receipt fields visible.

---

### 2.6 · Payment matching must be exact

**Issue:** The invoice payments list may contain multiple payments; the receipt's `paymentUuid` must be matched exactly. A missing match is treated as the neutral failure state.

**Severity:** Low-Medium — correctness.

**Evidence:**
- AC2: "matched on `paymentUuid`."

**Recommended brief amendment:**
> In `ReceiptScreen`, find `payments.find((p) => p.paymentUuid === receipt.paymentUuid)`. Validate the matched object's `state` and `receiptUuid` shape. If no match, treat as payment-status failed.

---

### 2.7 · T114's test expectations for request count must be updated, not bypassed

**Issue:** T114's AC1 asserts that visiting a receipt issues exactly one request. Once T115 adds the payments read, a receipt visit will issue two requests (receipt first, then payments). T114's cases can stay green only if their expectations are updated to reflect the second read where the frozen brief now allows it.

**Severity:** Medium — regression guard / test maintenance.

**Evidence:**
- Constraint: "T114's 35 cases stay green. The pins of exactly one request change to 'the receipt read first' only where the frozen brief now allows the second read. Each change is recorded."

**Recommended brief amendment:**
> Record every T114 test whose `requests()` assertion changes. The new expectation should be `[`GET /api/v1/receipts/{uuid}`, `GET /api/v1/invoices/{invoiceUuid}/payments`]`, preserving order. No T114 case should be weakened; each should still assert no timer and no extra receipt reads.

---

### 2.8 · T112's pre-ATTESTED guard must remain untouched

**Issue:** T112 asserts no receipt link before ATTESTED. T115 extends the link to HELD-with-receipt (post-attestation). The T112 fixture for HELD is a pre-attestation hold with `receiptUuid: null`, so it should remain green without changes.

**Severity:** Medium — regression guard.

**Evidence:**
- Constraint: "T112's 12 cases stay green unchanged."
- T112 test fixture includes "HELD before attestation (live, no receipt)" only.

**Recommended brief amendment:**
> Confirm: do not modify T112's test file. Run the full T112 suite after implementation; any failure means the link condition leaked to pre-ATTESTED states.

---

### 2.9 · Census pins must be updated

**Issue:** The generated-client census and the design-system key pin will gain new entries. The brief mentions these explicitly.

**Severity:** Low — mechanics.

**Evidence:**
- Brief "Files to Modify": "the census pins: the generated-client census gains the second read; the key pin gains the new keys."

**Recommended brief amendment:**
> Define the expected census changes:
> - In `src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`, add a second `{ file: 'features/invoices/ReceiptScreen.tsx', method: 'GET', kind: 'reader', streams: false }` row after the existing T114 row.
> - In `src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`, add any new catalogue keys (e.g., `receipt.statusFailed`, and `receipt.paymentStateLabel` if chosen) to the invoice/receipt key list.

---

### 2.10 · The receipt's 15 signed fields must stay visible and unchanged in all states

**Issue:** AC1 says all fifteen fields still show, unchanged, even when the payment is HELD. The status line is an addition, not a replacement.

**Severity:** Low — scope guard.

**Evidence:**
- AC1: "all fifteen fields still show, unchanged; a status line ... shows alongside them."

**Recommended brief amendment:**
> The T115 test should assert the same 15 field rows as T114, plus one additional status row, for a HELD-with-receipt receipt. No field value should change.

---

### 2.11 · No reason is named

**Issue:** R56 says a hold names no compliance reason. A post-attestation hold is a reorg, but the view must still not name a reason.

**Severity:** Low — locked rule.

**Evidence:**
- AC4: "Nothing names a reason, on the receipt or the entry."
- `statusKey` for HELD-with-receipt already returns `paymentState.held` ("On hold"), not a reason.

**Recommended brief amendment:**
> Use only the existing status keys. Do not add copy such as "Held after attestation" or "Reorg".

---

### 2.12 · Out-of-scope items must stay out

**Issue:** The brief lists FU-T115-1 (backend transition), client-side caching (T116), and naming a reason as out of scope. These should not be implemented.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope / Out": FU-T115-1, client-side caching (T116), naming a reason.

**Recommended brief amendment:**
> State: the SPA does not optimistically perform ATTESTED→HELD; it merely reflects whatever state the payments list returns. No caching changes from T116 are included.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T115-1 | How the receipt view learns the hold | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T115-2 | Does a held payment with a receipt link it? | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| — | Receipt status-line label: reuse `invoice.paymentStateLabel` or add `receipt.paymentStateLabel`? | Brief does not specify; needs a decision before implementation. |

---

## 4 · Conclusion

T115 is a small but delicate extension of T114. The main design work is sequencing the second read and updating the test/census pins that T114 introduced. The brief should lock both open questions to option (a), choose a label for the receipt status line, and explicitly list the T114 test pins that will change. If those clarifications are made, the implementation is straightforward.

**Recommended verdict:** do not freeze the brief until OQ-T115-1 and OQ-T115-2 are owner-resolved and findings 2.4 (status label), 2.5 (neutral copy), 2.7 (T114 pins), and 2.9 (census updates) are clarified. Findings 2.2, 2.6, 2.8, 2.10, 2.11, and 2.12 are lower priority but should be folded in if accepted.
