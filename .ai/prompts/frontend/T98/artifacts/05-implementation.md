<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T98 · Phase 5 — Implementation

| File | Change |
|---|---|
| `libs/ts/api-client/src/generated/payments.ts` (new, generated) | `openapi-typescript` over `payments.yaml`; never hand-edited |
| `libs/ts/api-client/package.json`, `src/index.ts` | `generate` gains the third contract; `createPaymentsClient()` (`baseUrl: ''`) and the payments types |
| `frontend/src/api/client.ts` | D2: `createPaymentsApi(boundary, rateLimit?)`, the notice first and then the boundary, as `createAuthApi`; `PAYMENTS_PUBLIC_OPERATIONS` and `PAYMENTS_FINAL_401_OPERATIONS`, both empty |
| `features/invoices/amount.ts` (new) | D5: `scaleBaseUnits`, string operations only |
| `features/invoices/InvoicesScreen.tsx` (new) | D4, D6, D7: heading focused on arrival; one literal `GET '/api/v1/invoices'`; `readInvoices` validates every shown field (`[]` valid); a `StatusRegion` with the loading, failed and empty lines; an `EntryList` of Reference, State, Amount, Token, Chain, Created |
| `features/invoices/InvoicesRoute.tsx` (new) | D1: `useCanSeeInvoices()` → the screen, else home |
| `auth/roles.ts` | D1: `canSeeInvoices` (exact-case `MERCHANT`) and `useCanSeeInvoices` (re-read on navigation) |
| `app/routes.tsx` | `INVOICES_PATH` promoted from its literal; its element |
| `app/AuthenticatedLayout.tsx` | the "Invoices" link for MERCHANT, before Admin |
| `i18n/catalogue.ts` | `shell.invoices` and 18 `invoices.*` keys (D3) |

**Found while testing, against the frozen D6:** the contract does not list `reference` as required, so an invoice
without one must be read, not refused. The reader now takes an absent reference as null ("None").

## Fallout: rows added

| Suite | Edit |
|---|---|
| `generatedClientCompiles` | the `generate` script text; **two new cases**: `payments.ts` reproduced byte for byte, and `/api/v1` in `payments.ts` alone |
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | `createPaymentsApi`, `createPaymentsClient`, `PaymentsApi`; an `InvoicesScreen` GET reader row |
| L4 role-gate budgets (`identityErrors…`, `sasRefusal…`) | a second `auth/roles.ts` gate, `.includes('merchant`, count 1 |
| `signOutClearsMemoryAndEndsSasSession` | `InvoicesScreen.tsx`'s two build-time tables excused |
| route pins (`routesResolve…`, `publicRouteSet…`, `failedRenewal…`) | `invoices` carries an element, behind the session guard |
| design-system pins | render site 22 → 23, union 45 → 46, the three quoting suites; +19 keys |
| `unauthenticatedRoutes…`, `returnTarget…` | their `/invoices` visitor holds MERCHANT (as their `/admin` visitor holds ADMIN), and the banner on `invoices` reads Invoices + Sign out |

## Deviation: an assertion narrowed, for the owner

**`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`, AC2's role case.** It asserted the role module never names
MERCHANT, reading L5/R10 as "nothing on the bootstrap path can tell a USER from a MERCHANT". The banner now offers
Invoices to MERCHANT, so it names it once. **The case now asserts what R10 protects:**
- the bootstrap account (`[]` or `['USER']`) gets `false` from every role read, so its chrome is unchanged;
- MERCHANT is named exactly once, in `canSeeInvoices`;
- the layout imports only the two hooks.

A MERCHANT link hints nothing about enrollment: a token can only hold MERCHANT once enrollment is confirmed (the
backend 409s the grant otherwise). **OQ-T98-7 (owner):** if L5 is meant literally, so that no screen may differ
between USER and MERCHANT, the Invoices link moves off the banner.

## Gates

`tsc` 0, `oxlint` 0, whole **3334 / 3334**, 82 files.
