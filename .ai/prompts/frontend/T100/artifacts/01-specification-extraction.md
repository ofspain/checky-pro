<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T100 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the SPA SHALL show under- and overpayment discrepancies |
| L7, `agents.md:70-72` | amounts never a JS `Number`; string or bigint shifting; every display scaled |
| L8 | states shown truthfully; HELD never "pending" |
| L4 (by analogy) | another merchant's invoice and an unknown one read the same (the server already answers both 404) |
| T99 | a module naming an amount joins `AMOUNT_MODULES` with its reason |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | `/app/invoices/:id` renders an invoice screen for MERCHANT (others home), reading `GET /api/v1/invoices/{id}` and `GET …/payments`; the heading is focused on arrival |
| AC2 | It shows the invoice: Reference, State, Amount, Token, Chain, Pay to, Created, Expires |
| AC3 | **An UNDERPAID invoice shows "Paid" (the payment's amount) and "Short by" (invoice − payment)**, both scaled by the invoice's decimals, computed exactly. Shown only when exactly one payment carries `amountDiscrepancy: "UNDERPAID"` and a digit-string amount less than the invoice's; otherwise no shortfall line, and no guess |
| AC4 | A malformed `:id` is refused locally ("No invoice was found.", nothing sent); a 404 shows the same line; 403, 500, transport, a non-200 2xx and invalid bodies show could-not-load; 401 is the boundary's |
| AC5 | Text not markup; no key leaks; the amount scan's reach list gains the new modules; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T100-1** | **The shortfall lives on the invoice detail screen**, which T100 builds at `/app/invoices/:id` (the email link's target, until now blank). The list keeps "Underpaid" by name. **T103 then adds only the list's link to it.** The alternative, a payments read per underpaid row in the list, fans out one request per discrepant invoice and gives each row its own loading and failure |
| **OQ-T100-2** | **`BigInt` subtraction** in `amount.ts` (`baseUnitDifference`), as `agents.md` allows; the result is scaled by `scaleBaseUnits` |
| OQ-T100-3 | **The payment is chosen strictly**: exactly one payment with `amountDiscrepancy` `UNDERPAID`; otherwise the screen shows the state and no shortfall. Two payments (which Q2 rules out) are not summed |
| OQ-T100-4 | The detail reads both endpoints on arrival; the payments read runs for every state (T105+ will show payments), and its failure hides only the shortfall, not the invoice |
| OQ-T100-5 | No receipt is shown for an underpaid payment (R17 attests none; R33 shows none before ATTESTED) |
