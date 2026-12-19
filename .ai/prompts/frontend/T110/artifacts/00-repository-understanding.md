<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T110 · Phase 0 — Repository Understanding

## 1 · Where it lands

`InvoiceDetailScreen` reads the invoice and its payments once, in one `useEffect` (`:108`). T105-T109 render the
payments from that read. Nothing re-reads it, so a state change shows only after a page reload. The SPA has no timer
anywhere (`setInterval`/`setTimeout`: none outside tests).

## 2 · The two mechanisms that exist

| | The notification stream (`GET /notifications/stream`, SSE, R59) | Re-reading `GET /invoices/{uuid}/payments` |
|---|---|---|
| Built in the SPA | **no**. T123-T127 build the reader | yes, T100's generated-client call |
| What it carries | an `InAppNotification` (title, body, link), for **`payment.seen` and `payment.finalized` only** (`ParkedPaymentEventRepository.java:30`; no other payment kind exists in the notification service) | the full current `PaymentResponse` list |
| Reaches ATTESTED, HELD, a reorg | **no**: no notification is sent for them | yes |
| L6 | a named exception (R59) | the generated client, as every other call |

**So the stream cannot by itself make every state change appear.** Reorgs (T106-T107), HELD (T108) and ATTESTED
would stay stale. Re-reading is the only mechanism that reaches them all.

## 3 · What also changes

The invoice's own `state` moves with its payments (OPEN → PAID, → HELD; T108's live capture). If only the payments
were re-read, an ATTESTED payment would sit under an invoice still reading "Open".
