<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T100 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T100 — Underpayment discrepancy (`tasks.md:195`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: where the shortfall lives and how to compute it safely

T100 introduces the invoice detail screen and the first amount arithmetic beyond simple scaling. The biggest decision is OQ-T100-1: putting the shortfall on the detail screen rather than in the list row. The brief proposes this but flags it for owner input. The second concern is BigInt subtraction: it must be exact, never use `Number`, and handle edge cases like payment amount being null or the invoice/payment having mismatched decimal places.

---

## 2 · Findings

### 2.1 · OQ-T100-1 should be owner-confirmed before freezing

**Issue:** OQ-T100-1 proposes that the underpayment shortfall lives on the invoice detail screen at `/app/invoices/:id`, with the list keeping only the "Underpaid" state label. The alternative — reading payments per list row — would fan out requests and create per-row loading/failure states. The brief labels this as owner-weighable but appears ready to proceed without a recorded decision.

**Severity:** Medium-High — architectural scope decision.

**Evidence:**
- OQ-T100-1: "The shortfall lives on the invoice detail screen ... T103 then adds only the list's link to it."
- Brief: "OQ-T100-1 (where the shortfall lives) is the one Kimi, and the owner if they wish, should weigh; it decides T103's scope too."

**Recommended brief amendment:**
> Record the owner's decision explicitly: either (a) confirm the detail-screen approach as the frozen design and state that T103's scope is limited to adding a list link, or (b) choose the list-row approach and expand T100/T103 accordingly. Until decided, do not freeze the brief.

---

### 2.2 · Payments read failure must not hide the invoice

**Issue:** OQ-T100-4 says the detail reads both endpoints on arrival and that a payments read failure hides only the shortfall, not the invoice. This is a subtle requirement. The brief needs to be explicit about the UX: does a failed payments read show nothing in the discrepancy area, a could-not-load line for that section only, or silently omit the shortfall?

**Severity:** Medium — UX/error-handling clarity.

**Evidence:**
- OQ-T100-4: "the payments read runs for every state ... and its failure hides only the shortfall, not the invoice".
- AC4: could-not-load line for the whole screen on certain failures.

**Recommended brief amendment:**
> Define the payments-read failure behaviour: render the invoice normally and omit the discrepancy section (no "Paid"/"Short by" lines). Do not render the screen-level could-not-load line for a payments failure. Add a test asserting the invoice fields are present while the shortfall section is absent after a payments transport/500/403 failure.

---

### 2.3 · The shortfall condition is strict and needs precise validation

**Issue:** AC3 says the shortfall is shown only when exactly one payment carries `amountDiscrepancy: "UNDERPAID"` and a digit-string amount less than the invoice's. The contract allows `amount` to be null on a payment and allows multiple payments. The brief does not define what happens if:
- The single payment has `amountDiscrepancy: "UNDERPAID"` but `amount: null`.
- There are two payments, one UNDERPAID and one without discrepancy.
- The payment amount is greater than or equal to the invoice amount despite `UNDERPAID`.

**Severity:** Medium — edge-case ambiguity.

**Evidence:**
- AC3 as stated.
- `payments.yaml`: `PaymentResponse.amount` is nullable; `amountDiscrepancy` is nullable enum `UNDERPAID`/`OVERPAID`.

**Recommended brief amendment:**
> Define: show "Paid" and "Short by" only when there is exactly one payment, its `amountDiscrepancy` is `"UNDERPAID"`, and its `amount` is a digit string strictly less than the invoice amount. In all other cases (null amount, zero/one/two+ payments without a single valid UNDERPAID, amount >= invoice amount), show the invoice state and no discrepancy lines.

---

### 2.4 · Scaling the paid amount by the invoice's decimals assumes token consistency

**Issue:** AC3 says both "Paid" and "Short by" are scaled by the invoice's decimals. The payment has its own `tokenDecimals` field. If the invoice and payment ever disagree on decimals (e.g., due to a backend bug), scaling the payment by invoice decimals would be wrong. The contract implies they should match, but the SPA should be defensive.

**Severity:** Low-Medium — defensive-validation gap.

**Evidence:**
- AC3: "both scaled by the invoice's decimals".
- `payments.yaml`: both `InvoiceResponse` and `PaymentResponse` have `tokenDecimals`.

**Recommended brief amendment:**
> State that the detail screen scales all amounts by the invoice's `tokenDecimals`. Add a validation rule: if a payment's `tokenDecimals` differs from the invoice's, treat the payment as invalid for discrepancy purposes and show no shortfall line. This prevents displaying a nonsense shortfall if the server ever sends mismatched data.

---

### 2.5 · `baseUnitDifference` needs exact semantics for negative results

**Issue:** OQ-T100-2 proposes BigInt subtraction in `amount.ts`. The function `baseUnitDifference(a, b)` should presumably return `a - b` as a string. But what if `b > a`? Should it return a negative string? Should it throw? For underpayment, the caller ensures `b < a`, but the utility may be reused in T101 for overpayment (`b > a`).

**Severity:** Low — API-design clarity.

**Evidence:**
- OQ-T100-2: "`BigInt` subtraction in `amount.ts` (`baseUnitDifference`), as `agents.md` allows; the result is scaled by `scaleBaseUnits`".
- T101 will need overpayment (payment > invoice).

**Recommended brief amendment:**
> Define `baseUnitDifference(a, b)` as returning the signed difference `a - b` as a decimal string (no sign when zero). Assert it handles `a > b`, `a < b`, and `a === b`. The detail screen shows the absolute value with "Short by" or "Over by" labels, but the utility itself is signed.

---

### 2.6 · Malformed `:id` local refusal must not send a request

**Issue:** AC4 says a malformed `:id` is refused locally and shows "No invoice was found." The brief should be explicit that no `GET /api/v1/invoices/{id}` or `…/payments` request is sent when the URL parameter is not a valid UUID.

**Severity:** Low — precision gap.

**Evidence:**
- AC4: "A malformed `:id` is refused locally ('No invoice was found.', nothing sent)".

**Recommended brief amendment:**
> Confirm: use `isValidUuid` (or equivalent) on the route parameter before any fetch. If invalid, set state to `{ kind: 'notFound' }` and render the not-found line. Assert in tests that `mockFetch` receives no invoice-detail or payments request.

---

### 2.7 · 404 and malformed ID share the same line but have different causes

**Issue:** AC4 says both malformed `:id` and 404 show "No invoice was found." This is good UX consistency, but tests must distinguish them: malformed ID is local, 404 is after a server round-trip. The brief should note both are tested.

**Severity:** Low — test clarity.

**Evidence:**
- AC4 as stated.

**Recommended brief amendment:**
> Add two test cases: one with an invalid URL parameter (no request sent), one with a valid parameter and a server 404. Both assert the same "No invoice was found." line, but the 404 case also asserts exactly one invoice GET was attempted.

---

### 2.8 · Invalid body shapes for invoice and payments must be handled separately

**Issue:** AC4 says invalid bodies show could-not-load. Since there are two reads, an invalid invoice body should fail the whole screen, but an invalid payments body should hide only the shortfall (per OQ-T100-4). The brief needs to clarify this asymmetry.

**Severity:** Low — error-handling precision.

**Evidence:**
- AC4: invalid bodies show could-not-load.
- OQ-T100-4: payments failure hides only shortfall.

**Recommended brief amendment:**
> Define: an invalid invoice body (non-200 2xx, malformed array/object, missing required fields) renders the screen-level could-not-load line. An invalid payments body omits the discrepancy section but still renders the invoice. Add tests for both.

---

### 2.9 · The detail screen reads payments for every state, including OPEN

**Issue:** OQ-T100-4 says the payments read runs for every state. This means an OPEN invoice (no payments yet) still fetches `/payments`, which returns `[]`. This is slightly wasteful but consistent with T105+. The brief should acknowledge it.

**Severity:** Low — performance/behaviour note.

**Evidence:**
- OQ-T100-4 as stated.
- `payments.yaml`: `GET /api/v1/invoices/{invoiceUuid}/payments` returns `[]` for an invoice with no payments.

**Recommended brief amendment:**
> State that the detail screen always fetches payments on arrival, even for OPEN/PAID/etc., and that an empty payments array simply means no discrepancy lines. T105+ will reuse this data.

---

### 2.10 · T99's `AMOUNT_MODULES` must be updated

**Issue:** AC5 says the amount scan's reach list gains the new modules. The brief lists T99's `AMOUNT_MODULES` as a file to modify. The new modules are likely `InvoiceDetailScreen.tsx` and `amount.ts` (if `baseUnitDifference` is added there).

**Severity:** Low — mechanics.

**Evidence:**
- AC5: "the amount scan's reach list gains the new modules".
- Brief "Files to Modify": T99's `AMOUNT_MODULES`.

**Recommended brief amendment:**
> Specify the exact modules to add to `AMOUNT_MODULES`: `features/invoices/InvoiceDetailScreen.tsx` (reason: computes and displays paid/shortfall amounts) and `features/invoices/amount.ts` (reason: adds `baseUnitDifference`).

---

### 2.11 · Catalogue keys for "Paid" and "Short by" need to be added

**Issue:** AC3 introduces two new labels: "Paid" and "Short by". These are UI copy and need catalogue keys. The brief does not list them explicitly.

**Severity:** Low — copy/localisation.

**Evidence:**
- AC3: "shows 'Paid' (the payment's amount) and 'Short by' (invoice − payment)".
- L11: catalogue-only strings.

**Recommended brief amendment:**
> Add catalogue keys `invoices.paidLabel`, `invoices.paidAmount`, `invoices.shortByLabel`, `invoices.shortByAmount` (or equivalent), and test that the rendered labels use them.

---

### 2.12 · The route parameter type must be validated before path interpolation

**Issue:** The generated client expects `invoiceUuid` in the path to be a string. If the route parameter is not a valid UUID, passing it to the client could still send a request with a malformed path. The local refusal must happen before calling `createPaymentsApi().GET(...)`.

**Severity:** Low — safety.

**Evidence:**
- Brief constraint: "Literal `GET '/api/v1/invoices/{invoiceUuid}'` and `…/payments` with `params.path`".
- AC4: malformed `:id` refused locally.

**Recommended brief amendment:**
> Define the order: validate `invoiceUuid` from `useParams()`; if invalid, render not-found immediately; otherwise call both GET endpoints with `params.path: { invoiceUuid }`.

---

### 2.13 · "Blocked on Q2" in the task statement conflicts with proceeding

**Issue:** The task statement verbatim says "Blocked on Q2." The brief treats nothing as blocking. As with T98/T99, the brief should explain why Q2 is no longer blocking.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Underpayment discrepancy.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., MERCHANT role and payments contract are available). If unresolved, do not freeze the brief.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T100-1 | Where the shortfall lives | Needs owner confirmation; decides T103 scope. |
| OQ-T100-2 | BigInt subtraction in `amount.ts` | Acceptable if `baseUnitDifference` semantics are defined. |
| OQ-T100-3 | Strict payment selection | Acceptable if null/invalid edge cases are defined. |
| OQ-T100-4 | Payments read for every state | Acceptable if failure behaviour is explicit. |
| OQ-T100-5 | No receipt for underpaid payment | Out of scope; handled by T112+. |

---

## 4 · Conclusion

T100 is the first task that performs amount arithmetic beyond scaling and introduces the invoice detail screen. The brief is directionally sound, but OQ-T100-1 (where the shortfall lives) needs owner confirmation, and several edge cases around payment validation, decimal mismatch, and error handling need to be explicit. The BigInt approach aligns well with `agents.md`.

**Recommended verdict:** do not freeze the brief until OQ-T100-1 is owner-resolved and findings 2.2–2.4 (payments failure, strict shortfall condition, decimal scaling) are clarified. Once those are resolved, the brief can be frozen with findings 2.5–2.13 folded in as explicit constraints.
