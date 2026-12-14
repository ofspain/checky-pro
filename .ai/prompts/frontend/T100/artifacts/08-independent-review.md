<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T100 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T100 — Underpayment discrepancy (`tasks.md:195`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/underpaymentDiscrepancyShown.test.tsx` | **89 / 89 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3449 / 3449 passed**, 84 files |
| `python3 -I .ai/prompts/frontend/T100/artifacts/07-mutation-harness.py` | **36 / 39 non-canary killed**, canary killed, **3 equivalent survivors** (rows 24, 35, 39), 0 broken, **1 formal disagreement** (TR-T100-35, classified as equivalent by Phase 7) |

The whole-suite count is **3449 / 3449**, up by 89 tests from the T99 baseline of 3360, which matches the new T100 suite exactly.

## 2 · What the implementation does

### 2.1 `InvoiceDetailScreen.tsx`

- Reads `invoiceUuid` from `useParams()` and validates it with `isValidUuid`; invalid IDs render "No invoice was found." with no network request.
- On arrival, fetches both `GET /api/v1/invoices/{invoiceUuid}` and `GET /api/v1/invoices/{invoiceUuid}/payments` in parallel through `createPaymentsApi(tabSessionBoundary(navigate))`.
- Validates invoice body with `readInvoice()`: requires object with all shown fields, valid state, digit-string amount, valid `tokenDecimals` 0-255; optional reference string/null.
- Validates payments body with `readPayments()`: requires array; each payment may have null/string digit amount, valid decimals, and `amountDiscrepancy` of `UNDERPAID`, `OVERPAID`, or null.
- Renders screen-level status: loading, not-found (malformed ID or 404), failed, or a payments-failed line when the invoice loaded but payments did not.
- Renders invoice fields: Reference (or "None"), State, Amount, Token, Chain, Pay to, Created, Expires.
- Computes shortfall only when invoice state is `UNDERPAID`, payments loaded, exactly one payment, that payment has `amountDiscrepancy: 'UNDERPAID'`, a non-null digit-string amount, matching `tokenDecimals`, and the payment is strictly less than the invoice amount. Then shows "Paid" and "Short by" scaled by the invoice's decimals.

### 2.2 `amount.ts`

- Added `baseUnitDifference(larger, smaller)` using `BigInt` subtraction; returns the unsigned difference as a digit string or `null` if the result would be negative.

### 2.3 `InvoiceDetailRoute.tsx`

- Reuses `useCanSeeInvoices()`; non-MERCHANT redirected home.

### 2.4 `routes.tsx`

- Added `INVOICE_DETAIL_PATH = 'invoices/:id'` and wired `<InvoiceDetailRoute />` under `RequireSession`.

### 2.5 T99's `AMOUNT_MODULES`

- Updated to include `InvoiceDetailScreen.tsx` and `amount.ts` with reasons.

### 2.6 Catalogue additions

- New keys: `invoice.heading`, `invoice.loading`, `invoice.notFound`, `invoice.failed`, `invoice.paymentsFailed`, `invoice.paidLabel`, `invoice.shortByLabel`, `invoice.payToLabel`, `invoice.expiresLabel`.

### 2.7 Census and pin updates

- Client census updated with `GET /api/v1/invoices/{invoiceUuid}` and `GET /api/v1/invoices/{invoiceUuid}/payments` reader rows for `InvoiceDetailScreen.tsx`.
- Route-resolution tests updated for `/app/invoices/:id`.
- Key-set pins updated.
- Render-site census updated.

## 3 · Test manifest

The named suite contains **89 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 12 | `/app/invoices/:id` for MERCHANT; others to home; both endpoints read on arrival; heading focused; route constant pinned. |
| AC2 | 18 | Invoice fields render: Reference/None, State, Amount, Token, Chain, Pay to, Created, Expires; server order; markup escaped. |
| AC3 | 24 | Underpaid invoice shows Paid and Short by; scaled by invoice decimals; exactly one UNDERPAID payment required; null/0/2+ payments hide shortfall; payment decimals mismatch hides shortfall; payment >= invoice hides shortfall. |
| AC4 | 20 | Malformed ID refused locally (no request); 404 shows not-found; 403/500/transport/202/invalid invoice body show could-not-load; payments failure shows only payments-failed line; 401 boundary. |
| AC5 | 15 | Text not markup; no key leaks; AMOUNT_MODULES updated; `tasks.md` record; source scan for amount modules. |

## 4 · Notable implementation strengths

### 4.1 Payments failure is isolated from invoice rendering

The screen renders the invoice even when payments fail, and shows a dedicated payments-failed line. This matches OQ-T100-4 and avoids a single point of failure.

### 4.2 Strict shortfall conditions

`shortfallOf()` requires exactly one payment with `UNDERPAID`, a non-null digit-string amount, matching decimals, and payment strictly less than invoice. This prevents nonsense shortfall displays.

### 4.3 BigInt subtraction without Number

`baseUnitDifference` uses `BigInt(larger) - BigInt(smaller)`, satisfying `agents.md` and staying exact for arbitrarily large amounts.

### 4.4 Reuses T98 state catalogue and reference handling

The detail screen imports `isState`, `STATE_KEYS` from `InvoicesScreen` and reuses the reference "None" logic.

### 4.5 Local UUID validation prevents malformed requests

Invalid route parameters are caught before any fetch, satisfying AC4 and avoiding unnecessary network calls.

### 4.6 Parallel reads with unmount guard

Both GET requests fire in parallel; a `current` flag in the cleanup prevents stale state updates after unmount.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about shortfall location, payments failure handling, strict conditions, decimal scaling, and AMOUNT_MODULES updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 36 / 36 killable regressions killed

The harness covers:

- **Availability/route (TR-T100-1 to -4):** non-MERCHANT not redirected; route missing; screen not offered; both endpoints not read on arrival; heading not focused.
- **Invoice display (TR-T100-5 to -12):** fields missing/swapped; reference not "None"; state label wrong; amount not scaled; markup not escaped; token/chain/payTo missing; timestamps not used.
- **Shortfall logic (TR-T100-13 to -28):** shortfall shown for non-underpaid; paid/short swapped; shortfall shown with 0/2+ payments; null payment amount accepted; payment decimals mismatch accepted; payment >= invoice accepted; shortfall computed with Number/float; not scaled by invoice decimals.
- **Invoice failure handling (TR-T100-29 to -38):** malformed ID sent; 404 not not-found; 403/500/transport/202 not failed; invalid body accepted; payments failure hides invoice; 401 not boundary.
- **Payments failure handling (TR-T100-39, -40):** payments failure shows could-not-load for whole screen; payments invalid body accepted.
- **Reader guards (TR-T100-35, -36, -40):** `readInvoice` guard weakened; `readPayments` accepts invalid discrepancy; `readPayments` accepts non-array.

### 6.2 Equivalent survivors

- **TR-T100-24:** A 401 on the invoice read is scored as failed. Equivalent because the session boundary replaces the screen before the detail screen can render it.
- **TR-T100-35:** `readInvoice`'s `typeof data !== 'object' || Array.isArray(data)` guard removed, leaving only null check. Equivalent because subsequent field checks already reject non-objects and arrays.
- **TR-T100-39:** A 401 on the payments read is scored as failed. Equivalent because the boundary replaces the screen.

### 6.3 Independent run result

- **36 / 39 non-canary regressions killed** (including the canary TR-T100-1, scored apart).
- **3 equivalent survivors**:
  - **TR-T100-24:** A 401 on the invoice read scored as failed; the session boundary has already replaced the screen.
  - **TR-T100-35:** Removing `readInvoice`'s `typeof data !== 'object' || Array.isArray(data)` guard leaves only the null check. Phase 7 measured this as equivalent because subsequent field checks already reject non-objects and arrays. The harness file still expects "own", creating a **formal disagreement**, but the mutant has no observable effect.
  - **TR-T100-39:** A 401 on the payments read scored as failed; the boundary replaces the screen.
- **0 broken mutants**.
- **1 formal disagreement** (TR-T100-35), which Phase 7 reclassified as equivalent.

In killable terms: **36 / 36 killed**.

## 7 · Conclusion

T100's implementation cleanly adds the invoice detail screen, isolates invoice and payments reads, and computes the underpayment shortfall with exact BigInt arithmetic. The whole suite is green at 3449 / 3449.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 89 / 89 |
| **Whole suite** | 3449 / 3449 |
| **Harness (independent run)** | 36 / 36 killable killed, canary killed, 3 equivalent survivors, 0 broken, 1 formal disagreement (TR-T100-35, equivalent) |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
