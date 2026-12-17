<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T102 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the SPA SHALL show each invoice's state |
| `package.md:341-345` | the six states, OPEN to HELD, are final |
| payment-service R5 | the sweep moves OPEN → EXPIRED only when `expiresAt` has passed **and** no payment is in flight; otherwise the invoice stays OPEN and may still be paid |
| payment-service `design.md:27` | once EXPIRED, the watch is unregistered: **no further transaction to its address reaches the service** |
| L7, T98-T101 | amounts and states read as received; nothing derived from a JS number or the client's clock |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **An EXPIRED invoice reads "Expired", never "Open"**, in the list and on its detail screen, from the live EXPIRED body |
| AC2 | **The state is the server's, never the client's clock.** An OPEN invoice whose `expiresAt` has passed reads "Open" (R5: a payment may be in flight); an EXPIRED invoice whose `expiresAt` is in the future still reads "Expired" |
| AC3 | **An EXPIRED invoice is not shown as payable:** its detail screen shows no "Pay to" address (OQ-T102-1). Every other state keeps it |
| AC4 | Everything else on the screen is unchanged for EXPIRED: Reference, Amount, Token, Chain, Created, Expires |
| AC5 | Copy from the catalogue; no key leaks; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| OQ-T102-1 | **Hide "Pay to" on an EXPIRED invoice.** Its address is unwatched after expiry (`payment-service/design.md:27`), so showing it invites a payment the platform will never see. **Measured** (00 §2): 2.0 paid to an expired invoice's address and finalized leaves the invoice EXPIRED and its payments empty. Hiding needs no new copy. The alternative is to keep it with a warning line, which would need wording the spec does not define (the T101 no-new-wording precedent). **Owner item at Phase 4** |
| OQ-T102-2 | **No client-side expiry.** The screen shows the server's state verbatim, including an OPEN invoice past its `expiresAt`. Measured live: GET returns OPEN until the 5-minute sweep runs (00 §2). Deriving "Expired" from the clock would mislabel an invoice whose payment is still in flight (R5) |
| OQ-T102-3 | **An EXPIRED invoice that later turns PAID** (`InvoiceService.markOutcomeIfOpenOrExpired`) shows its new state on the next read. Refetching while open is T110's, not this task's |
