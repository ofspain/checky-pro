<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T114 · Phase 5 — Implementation

## Production

| File | Change |
|---|---|
| `features/invoices/ReceiptRoute.tsx` (new) | D6: MERCHANT (`useCanSeeInvoices`) sees `ReceiptScreen`; anyone else is sent home |
| `features/invoices/ReceiptScreen.tsx` (new) | The screen (D1, D3, D4, D5); details below |
| `app/routes.tsx` | `RECEIPT_PATH = 'receipts/:id'` replaces the literal in the declared set, which is otherwise unchanged; the element is attached |
| `InvoiceDetailScreen.tsx` | D2: a `TextLink` "View receipt" to `/receipts/{receiptUuid}`, only when `state === 'ATTESTED'` and the uuid is non-null |
| `i18n/catalogue.ts` | `invoice.viewReceipt`; a `receipt` group with the heading, three lines and sixteen labels |

**`ReceiptScreen.tsx` in detail:**
- **D3:** `isInvoiceId` (the shared uuid check) runs before any request. A malformed id, or a 404, reads `receipt.notFound`.
  A 401 is the boundary's. Anything else reads `receipt.failed`.
- **D4:** `readReceipt` requires all fifteen fields:
  - fourteen are strings;
  - `tokenDecimals` is an integer from 0 to 255;
  - `amount` is digits only.
- **D1:** sixteen labelled rows in the signed order. The amount appears twice: scaled (`scaleBaseUnits`) and as the
  signed base-unit string. The two timestamps go through `Timestamp`, whose `dateTime` is the signed string.
- **D5:** one read in a mount effect, with no timer.

## Existing pins grown (each a census that must name a new screen, call or module)

| Census | Growth |
|---|---|
| Attached-route pins: `publicRouteSet…`, `routesResolve…`, `failedRenewal…` (the list, and the guard loop) | gain `receipts/:id` |
| `unauthenticatedRoutesRedirect…` | the receipt visitor holds MERCHANT, as on the invoice routes |
| The design-system render-site list | gains `ReceiptScreen.tsx`: 25 → 26, union 51 → 52, with its three mirrors; the key pin gains the 21 keys |
| The generated-client census | gains the receipt reader |
| `AMOUNT_MODULES` | gains `ReceiptScreen.tsx` |
| `NOT_SESSION_STATE` | gains its field-name list (1 declaration, with a reason) |

**T112's 12 cases are unchanged and green.**
