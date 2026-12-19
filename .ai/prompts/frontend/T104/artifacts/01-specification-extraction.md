<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T104 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| L6 (`design.md:38`) | every backend call through the generated client |
| L7, `agents.md:70-72` | amounts are decimal strings; scaling by string or bigint shifting, never a JS number |
| R31 | invoices show state and amount as a decimal string |
| `agents.md:94-97` (LOCKED) | keyboard-operable, results announced in a live region, every string in the catalogue |
| contract | the six body fields above; `amount` never a JSON number |
| crypto-service L8 | EIP-55 / Base58Check addresses, enforced server-side |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **The create form submits through the generated client only:** one `POST /api/v1/invoices` via `createPaymentsApi`; the screen holds no `fetch`, `XMLHttpRequest` or hand-built URL |
| AC2 | **The body is the contract's:** `chain` one of the two enum values; `tokenContractAddress` and `payToAddress` as typed, trimmed; `tokenDecimals` an integer; `amount` the base-unit **string** from the typed decimal amount (OQ-T104-2), never a number; `reference` present only when not blank; nothing else |
| AC3 | **Local checks before sending** (OQ-T104-3): a field that is blank, a decimals value that is not a whole number 0-255, an amount that is not a positive decimal with no more fraction digits than the decimals, or a reference over 140 characters sends nothing and says which field |
| AC4 | **Answers:** 201 lands on the new invoice's detail screen (heading focused); 400 marks each field the server named and says the invoice was not created; any other failure says so in the live region and keeps every typed value; 401 is the boundary's; one submission at a time |
| AC5 | **Reached from the list:** a "New invoice" link on the list opens the form; only MERCHANT reaches it (as the list) |
| AC6 | Copy from the catalogue; no key leaks; `tasks.md`; the new screen joins T99's `AMOUNT_MODULES` |

## 3 · Open questions

| # | Proposal |
|---|---|
| OQ-T104-1 | **Chain: a new `ChoiceField` primitive** (a `fieldset` with a `legend` and one native radio per option), the only way to offer both chains without a select. TRON ships at launch (crypto `design.md:54`); locally it answers 503, which is the stack's, not the form's. The alternative, inferring the chain from the pay-to prefix (`0x…` / `T…`), needs no primitive but hides a choice the contract makes explicit. **Owner item at Phase 4** |
| OQ-T104-2 | **The merchant types a decimal amount** ("2.5") and the decimals; the SPA converts with a new `toBaseUnits(text, decimals)` in `amount.ts` (string shifting, L7). Typing base units would make the merchant do L7's arithmetic. Leading zeros are dropped; a value with more fraction digits than the decimals is refused, never rounded |
| OQ-T104-3 | **Local checks are shape only**: non-blank addresses (trimmed), 0-255 whole decimals, the amount rule, the 140 limit. **No checksum or address-format check**: EIP-55 needs Keccak-256, which the bundle lacks, and the server owns L8. Since the server answers 503 for a bad address (00 §2), the failure line must not claim an outage: "The invoice was not created. Check the details and try again." (FU-T104-2, backend: a bad address should be 400) |
| OQ-T104-4 | **The form is its own route, `invoices/new`**, linked from the list; react-router ranks the static segment above `invoices/:id`. On 201 the SPA lands on `/app/invoices/<new id>` when `isInvoiceId` passes, else on the list |
| OQ-T104-5 | **Reference: trimmed; blank sends no `reference`.** The server stores padding and `""` as sent (00 §2), and the list shows them verbatim; trimming keeps what the merchant meant. The 140 limit counts UTF-16 units, as the server's Java `String` does |
| OQ-T104-6 | **No preview of the base-unit figure** and no decimals lookup: the spec has no token registry, and the server accepts mismatched decimals (FU-T98-1). The decimals are the merchant's to give |
