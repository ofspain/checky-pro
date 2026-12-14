<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T98 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T98 — Invoice list states (R31) |
| **Statement** | *"Invoice list states. The list shows each state from OPEN to HELD by name. Verifies `invoiceListShowsStatesAndDecimalStringAmounts`. Cites R31. Blocked on Q2."* (`tasks.md:193`) |
| **Unblocked** | `tasks.md:170` note (2026-10-21): every "Blocked on Q2" in 98–133 predates Q2's resolution; each unit reads one endpoint of `payments.yaml` through the generated client (L6), amounts as decimal strings (L7) |
| **First** | T98 is the **first Phase 1b task**, the first payment-service call the SPA makes, and the first screen on `/app/invoices` |

## 1 · What exists

| Piece | State |
|---|---|
| Route `invoices` (and `invoices/:id`) | declared in `AUTHENTICATED_ROUTE_PATHS` (`routes.tsx:139-140`) **with no element**; the authenticated map returns `{ path }` for it (`routes.tsx`, after `ADMIN_PATH`) |
| A payments client | **none**. `libs/ts/api-client` generates `auth.ts` and `oidc.ts` only (`package.json` `generate`); `index.ts` exports `createAuthClient` and `createOidcClient`; `frontend/src/api/client.ts` wraps each behind the session boundary (`createAuthApi`, `createOidcApi`), and its own comment says a further client (payments, notifications) "takes the same notice and registers it first" |
| `generatedClientCompiles.test.ts` | reproduces the committed `auth.ts` and `oidc.ts` byte for byte from their contracts and pins the `generate` script's text |
| A role gate | `AdminRoute.tsx`: `useCanSeeAdminArea() ? <AdminScreen/> : <Navigate to=/home replace/>`; `roles.ts` reads the token's `roles` claim per call (display only) |
| The banner | `AuthenticatedLayout.tsx` shows an Admin link to ADMIN/COMPLIANCE and the sign-out button; nothing for MERCHANT |
| List primitives | `EntryList`, `FieldList`, `FieldListItem`, `Timestamp`, `Text`, `StatusRegion` (T94/T96/T97) |
| Money | **no amount formatter exists**. Base-unit scaling is verified by T131-T133 (R37), but `agents.md:70-72` (LOCKED, `[ALL]`) says **every display** scales and "showing the raw base unit as a human amount is a defect" |

## 2 · Contract

`GET /api/v1/invoices` (`listInvoices`), Bearer `[MERCHANT]`, `200` an array of `InvoiceResponse`: `invoiceUuid`,
`merchantAccountUuid`, `chain`, `tokenContractAddress`, `tokenDecimals` (integer), `amount` (a base-unit decimal string),
`payToAddress`, `reference` (nullable), `state` ∈ `OPEN, PAID, UNDERPAID, OVERPAID, EXPIRED, HELD`, `expiresAt`,
`createdAt`, `updatedAt` (`payments.yaml:35-47, 230-265`). No paging. Only the 200 is listed; errors are problem
documents.

## 3 · Measured live (2026-12-14, the local stack)

The stack needed repair first: anvil's saved state was truncated (`EOF while parsing`), so anvil, crypto and payment
were down. The file was **moved aside** (`state.json.corrupt-2026-12-14`, in the `anvil-data` volume) and the chain
started fresh; crypto-service followed the new chain without intervention.

| Request | Result |
|---|---|
| MERCHANT, no invoices | `200 []` |
| no token | `401` problem `unauthorized`, **no `WWW-Authenticate`** |
| **ADMIN, USER** | **`403`** problem `forbidden` |
| another MERCHANT | `200 []`: none of the first merchant's |
| **all six states**, produced by hand | `OPEN` (new), `PAID` (exact pay), `UNDERPAID` (paid 1.0 of 2.0), `OVERPAID` (2.0 of 1.0), `HELD` (`pay-blocked`), `EXPIRED` (a 1-minute TTL, restored to 60 afterwards) |
| order | `createdAt` descending (newest first) |
| keys | exactly the contract's twelve |
| `tokenDecimals` | `0`, `6`, `7` for the 6-decimal token, **`18`**, **`255`**: **all accepted on create** |
| `amount` | `"42"`, `"123456789012345678901234567890"` returned as sent; `"0"` → 400; **`"1.5"` → 503 `crypto-service-unavailable`**; **a JSON number `5` → 201** stored as `"5"` |
| `reference` | absent → `null`; `"  <b>x</b>  "` returned as sent |
| `chain` | `TRON` accepted (it never moves locally) |
| a token with one extra base64url character | `200`; a flipped signature byte, a changed payload or a dropped signature → `401`. The extra character carries no bits; auth-service behaves the same. **Not a finding** |

## 4 · Unknowns

| # | |
|---|---|
| U1 | **No token symbol** in `InvoiceResponse`: the SPA can show the scaled amount and the token's contract address, not "USDC" |
| U2 | **The scaling function is T131-T133's to verify** but `agents.md` forbids showing the unscaled value now. T98 must build it |
| U3 | A `tokenDecimals` of 255 scales `"1"` to 254 zeros after the point; the server accepts it (and accepts 7 for a 6-decimal token) |
| U4 | Whether a state outside the six fails the whole read, or is shown as sent |
| U5 | Who is offered the screen: the server serves MERCHANT only; ADMIN and USER get 403 |
