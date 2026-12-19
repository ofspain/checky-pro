<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T105 · Phase 0 — Repository Understanding

## 1 · Architecture (as it stands at 68923104)

- **Stack.** A React SPA under `/app` (L14), with routes in `app/routes.tsx`. Every backend call goes through the generated
  client (`api/client.ts`: `createPaymentsApi` wraps `@themistra/api-client` with the session boundary, L6).
- **Design system.** Primitives in `app/ui/`: 25 of them, pinned by `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`.
- **Copy.** In `i18n/catalogue.ts` (L11).
- **Persistence.** None: no API response is cached (service worker: shell only), and tokens are held in memory.
- **The payments area today:**
  - `features/invoices/InvoiceDetailScreen.tsx` (T100-T102) already reads `GET /api/v1/invoices/{uuid}/payments`, but
    `readPayments` keeps only `amount`, `tokenDecimals` and `amountDiscrepancy`, for the shortfall line. Its comment
    at `:47` says: "the payments list itself is T105's".
  - **No screen shows a payment's state.**
  - The `payments` path has been listed in `AUTHENTICATED_ROUTE_PATHS` since T40, with no element. The contract
    has **no** list-all-payments operation: payments are read per invoice (`listInvoicePayments`) only.

## 2 · Existing code this task touches

| Exists | Role |
|---|---|
| `InvoiceDetailScreen.tsx` + `readPayments` | the one payments read; the natural home of a per-payment view (T100's note) |
| `catalogue.ts` `invoice.*` | detail copy |
| `FieldList`/`FieldListItem`/`EntryList` | the list primitives T98/T100 render with |
| T100-T103 suites | pin the detail screen's fields, reads and the payments-failed line; the T98/T99 `AMOUNT_MODULES` scan reaches the detail screen |

New, if the brief holds: a payment-state reader and view, and copy for the six forward-path states.

## 3 · Patterns to follow

- Readers check the shape defensively and drop what they cannot read (T98 `readInvoices`, T100 `readPayments`).
- A state word comes from a catalogue key per enum value (T98's `STATE_KEYS`; HELD is never "pending", L8).
- One live region per screen.
- Route constants are read at render time (FU-T37-2).

## 4 · Testing conventions

- Vitest + jsdom, a fetch stub that answers per request, and **live bodies** captured from the local stack.
- Mutation harness: 68 copies of the machinery, plus a per-case audit.
- No `Clock` in the SPA. Fake `Date` only where expiry matters (T102).

## 5 · Measured on the local stack (2026-12-19)

Two invoices were paid with a fresh `dev-account MERCHANT`, and `GET …/payments` was polled every 2 s:

| Run | Mining | API states seen (confirmations) | `payments.verification_records` (from → to) |
|---|---|---|---|
| ae7f6a21 | 64 blocks at once (`chain finalize`) | SEEN (1) → FINALIZED (0) → ATTESTED (0) | ∅→SEEN (1), SEEN→FINALIZED (0), FINALIZED→ATTESTED |
| 20afd72b | one block every 1.5 s, 70 blocks | SEEN (2) for 55 s, then ATTESTED (0) | ∅→SEEN (2), SEEN→FINALIZED (0), FINALIZED→ATTESTED |

- **CREATED, WATCHING and CONFIRMING were never entered.** That holds both on the wire and in the server's own
  transition record, even with blocks mined one at a time.
- **`confirmations` never moves after SEEN** (it stayed at 2 across 55 blocks), and it reads **0** from FINALIZED on.
- **`amount` is `"0"` at SEEN.** The contract says it is "Null until finality reports it" (`payments.yaml`).
- **The API exposes no history.** A payment carries its current `state` plus `seenAt`, `confirmedAt`, `finalizedAt`,
  `reorgedAt` and `attestedAt`. `confirmedAt` stayed null on both runs.

The live bodies are saved for the suite (SEEN, and ATTESTED with `receiptUuid`).

## 6 · Known gaps

- **"The payment view shows CREATED … ATTESTED in that order"** cannot mean "the states this payment went through".
  The server records three, and the API returns one. What the view CAN show in that order is the forward path
  itself, with this payment's position on it. Which rendering is truthful under L8 is the design question (02,
  OQ-T105-1).
- **Backend (FU-T105-1, measured):** CONFIRMING is never entered; `confirmations` is frozen after SEEN and 0 after
  FINALIZED; `amount` is `"0"`, not null, before finality. I do not know whether any of these is intended.
- I do not know what `/app/payments` should show, given there is no list endpoint. This task does not need it.
