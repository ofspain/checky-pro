<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T98 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the SPA shows each invoice's state and its amount as a decimal string (and discrepancies: T100/T101) |
| L6 | every backend call through `libs/ts/api-client`, generated from `contracts/api/*.yaml` |
| L7, `agents.md:70-72` | amounts are never a JS `Number`; every display scales the base unit by the token's decimals with string or bigint shifting; **a raw base unit shown as a human amount is a defect** |
| L8, `agents.md:73-76` | states shown truthfully; `HELD` is never labelled "pending" |
| L11 | catalogue-only strings, live regions for async results |
| L15 | payment surfaces only behind the auth gate |
| client boundary (`agents.md:64`) | the 401 is the boundary's; screens do not renew |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | `/app/invoices` renders an "Invoices" screen for MERCHANT, read with one `GET /api/v1/invoices` on arrival; any other role is sent to home (the server answers them 403); the banner offers "Invoices" to MERCHANT only |
| AC2 | One entry per invoice in the server's order: Reference (or "None"), State, Amount, Token, Chain, Created (`Timestamp`) |
| AC3 | **Each of the six states by name**: Open, Paid, Underpaid, Overpaid, Expired, On hold. `HELD` never "pending" |
| AC4 | **The amount is the base-unit string scaled by `tokenDecimals` with string shifting**: `"1500000"`/6 → `1.5`, `"42"`/0 → `42`, `"1"`/6 → `0.000001`, a 30-digit amount exact. No `Number` on the path |
| AC5 | Loading, could-not-load (403, 500, transport, a non-200 2xx, an invalid body) and "No invoices yet." lines; 401 is the boundary's |
| AC6 | A payments client, generated from `payments.yaml` and reproduced byte for byte; behind the session boundary; text not markup; no key leaks; censuses; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T98-1** | **T98 builds the scaling** (`features/invoices/amount.ts`), because `agents.md` makes an unscaled display a defect today. T131-T133 later verify it as their own subject. Trailing fractional zeros are trimmed (`1.5`, not `1.500000`); a whole amount has no point |
| **OQ-T98-2** | **Token shown by contract address**, chain by its contract value (`ETHEREUM`, `TRON`): the contract carries no symbol |
| OQ-T98-3 | **A state outside the six fails the read**, as every reader here does for an out-of-contract value; the alternative is showing it as sent |
| OQ-T98-4 | **Validation:** an array; each item an object with string `invoiceUuid`, `chain`, `tokenContractAddress`, `createdAt`; `amount` matching `^[0-9]+$`; `tokenDecimals` an integer 0-255; `state` one of the six; `reference` a string or null |
| OQ-T98-5 | **MERCHANT only**: an `InvoicesRoute` gate like `AdminRoute`, and a banner link for MERCHANT. An ADMIN without MERCHANT is sent home |
| OQ-T98-6 | **Backend, FU-T98-1**: create accepts `tokenDecimals` 255 and a decimals value that disagrees with the configured token; a fractional `amount` is a 503 rather than a 400; a JSON-number amount is accepted though the contract says "never a JSON number" |
