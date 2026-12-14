<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T100 · Phase 5 — Implementation

| | |
|---|---|
| **Consumes** | `04-human-approval.md` (frozen D1-D9) |
| **Gates** | `tsc` 0; `oxlint` 0; whole suite **3449 / 3449**, 84 files (3360 + T100's 89) |

## 1 · Production

| File | Change |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx` | **New.** The `:id` check (D6), the two reads (D2), `readInvoice` and `readPayments` (D5), `shortfallOf` (D3), the screen |
| `features/invoices/InvoiceDetailRoute.tsx` | **New.** `useCanSeeInvoices() ? <InvoiceDetailScreen/> : <Navigate home/>` (D1) |
| `features/invoices/amount.ts` | `baseUnitDifference(larger, smaller)`: `BigInt` subtraction, `null` when negative (D4) |
| `features/invoices/InvoicesScreen.tsx` | `isState`, `STATE_KEYS`, `InvoiceState` exported **by an `export { … }` list**, not `export const` (§2.2) |
| `app/routes.tsx` | `INVOICE_DETAIL_PATH = 'invoices/:id'`, promoted from the literal; its element |
| `i18n/catalogue.ts` | `invoice.*`: 9 keys (D8, §2.3) |

## 2 · Deviations, each measured

### 2.1 D3 gains one condition: the invoice's state is UNDERPAID

D3 listed the payment's conditions only. The screen also requires **the invoice** to be `UNDERPAID`: the task is "an
underpaid invoice shows the shortfall", and a HELD or PAID invoice beside an underpaid payment is a state the server
decided otherwise about, which the SPA does not second-guess. Tested for all five other states.

### 2.2 The state table is exported by name list: `export const` would have hidden it from sign-out's scan

Exporting with `export const` failed `signOutClearsMemoryAndEndsSasSession` AC7: its module-scope pattern anchors on
`^const` (**FU-T39-1**), so the two tables vanished from the scan and `InvoicesScreen.tsx`'s excused count of 2 no
longer matched. **That is the open scan hole, reached for the first time by a real edit.** An `export { … }` list keeps
the declarations visible, and the count stays 2.

### 2.3 D8: the shared labels are read from `invoices`, not repeated

Reference, State, Amount, Token, Chain, Created, None and the six state words are T98's keys. `invoice.*` holds only
what the list does not have: heading, Pay to, Expires, Paid, Short by, and the loading, failed, not-found and
payments-failed lines.

### 2.4 `isValidUuid` imported from `features/admin/accountUuid.ts`

It is the one UUID rule in the SPA (T82, shared since T85). Moving it is out of scope. The screen also refuses an
`:id` with surrounding space, which `isValidUuid` would trim away. **Measured:** react-router decodes `%20` in a
param to a real space, so the check is reachable.

## 3 · Measured

| Claim | Measurement |
|---|---|
| T99's scan accepts the BigInt subtraction (D4) | the scan passed with `amount.ts` holding it; only the reach check failed, until the screen joined `AMOUNT_MODULES` |
| The live shapes | an invoice for 2.5 at 6, paid 1.000001, finalized: both UNDERPAID, the payment `FINALIZED` with no receipt. The bodies are the suite's fixture, verbatim |
| The hand-written expected values | `2^256 − 2` at 18 and `10^29 − 1` at 18, recomputed with Python's `Decimal` at 200 digits: equal |

## 4 · Older suites edited (all pins that name every screen, site, call or key)

`generatedClientCallsDoNotParseBodiesTheyNeverRead` (+2 reader rows), `publicRouteSetIsExactlyTheDeclaredSet` and
`routesResolveUnderAppPrefixOnly` (+`invoices/:id`), `failedRenewalTriggersCleanReauth…` (+`INVOICE_DETAIL_PATH`,
both lists), `unauthenticatedRoutesRedirectToSignIn` (MERCHANT token and banner on the detail path),
`screensRenderThroughDesignSystemPrimitivesOnly` (render sites 23→24, union 46→47, +9 keys), the three suites that
quote those counts, and T99's `AMOUNT_MODULES` (+the screen).
