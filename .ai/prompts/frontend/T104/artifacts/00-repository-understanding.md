<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T104 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T104 — Invoice create via client (R31, L6) |
| **Statement** | *"Invoice create via client. The create form submits through the generated client only. Verifies `invoiceCreateSubmitsThroughGeneratedClient`. Cites R31, L6. Blocked on Q2."* (`tasks.md:199`) |
| **Unblocked** | `tasks.md:171-174`: "Blocked on Q2" is stale |
| **Builds on** | T98 (list, `createPaymentsApi`), T100-T103 (detail screen, `INVOICE_DETAIL_PATH`, `isInvoiceId`), T99 (`amount.ts`, `AMOUNT_MODULES`) |

## 1 · What exists

| Piece | State |
|---|---|
| `contracts/api/payments.yaml` | `POST /api/v1/invoices` (`createInvoice`, MERCHANT): body `chain` (enum ETHEREUM, TRON), `tokenContractAddress`, `tokenDecimals` (0-255), `amount` (string, `^[1-9][0-9]*$`, base units, "never a JSON number"), `payToAddress`, optional `reference` (nullable, ≤ 140). 201 → `InvoiceResponse`. **Only 201 is listed** |
| `api/client.ts` | `createPaymentsApi(boundary)`: the generated client; its 401 boundary signs the tab out |
| `lintRejectsHandWrittenBackendFetch.test.ts` | L6's existing whole-`src` lint gate |
| `amount.ts` | `scaleBaseUnits` (base units → decimal string) and `baseUnitDifference`; **no decimal → base units** |
| `app/ui` | `Form`, `TextField`, `SubmitButton`, `TextLink`, `StatusRegion` …; **no select or radio primitive** |
| `ApiKeysScreen.tsx` | the nearest create form: `Form` + `TextField` + `SubmitButton`, one POST, status by HTTP status |
| routes | `invoices` (list), `invoices/:id` (detail); no create route |
| crypto-service spec | TRON ships at launch (`design.md:54`); EIP-55 on every EVM address and Base58Check on TRON (`design.md:12`, L8) |

## 2 · Measured on the local stack (2026-12-19, `POST /api/v1/invoices`, a fresh EIP-55 pay-to)

| Body | Answer |
|---|---|
| valid (ETHEREUM, the local token, 6, `"1500000"`) | **201**, OPEN |
| `chain: "TRON"` | **503** `crypto-service-unavailable` (no TRON node locally) |
| `chain: "ethereum"` | **400**, violation `chain` |
| pay-to `0xZZZ`, padded, or **lower-case** (not EIP-55) | **503**, not 400 |
| token `"nope"` | **503**, not 400 |
| token `0x111…1` (no such contract) | **201** |
| `tokenDecimals: 18` for the 6-decimal token | **201** (FU-T98-1) |
| `tokenDecimals: -1` | **400**, violation `tokenDecimals` |
| `amount: "0"` | **400**, violation `amount` |
| `amount: "01"`, `" 1 "` | **201**, stored as `"1"` |
| `reference` 140 / 141 characters | 201 / **400**, violation `reference` |
| `reference: ""`, `"  r  "` | **201**, stored as sent |
| no `payToAddress` | **400**, violation `payToAddress` |
| 400 body | `{type: …/validation-error, title, status, instance, violations: [{field, message}]}` |

**An unexplained 401:** for about three minutes (12:05-12:08Z) three freshly minted MERCHANT tokens were refused on
`POST` (401 `…/unauthorized`) while `GET /api/v1/invoices` with the same tokens answered 200; afterwards all three
POSTs succeeded. No service logged a line. In the SPA a 401 signs the tab out (FU-T104-1, backend).

## 3 · Unknowns

| # | |
|---|---|
| U1 | How the merchant picks a chain with no choice primitive |
| U2 | Whether the merchant types base units or a decimal amount |
| U3 | What the form checks locally, given the server answers 503 for a bad address |
| U4 | Where the form lives, and where a created invoice lands |
