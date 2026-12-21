<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T122 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:226`: "A flagged receipt shows the same warning. Verifies `addressPoisoningWarningOnReceipt`. Cites R55." The
restatement is `tasks.md:183`: "the receipt view takes the flag from its payment".

## 2 · Measured

| Fact | Source |
|---|---|
| **The receipt carries no flag.** `addressPoisoningFlag` appears in `payments.yaml` only at `:360` and `:393-395`, both in `PaymentResponse`. The signed receipt has no such field | `grep -n -i poison contracts/api/*.yaml` |
| **`ReceiptScreen` already reads its payment.** T115 D1: after the receipt loads, `GET /api/v1/invoices/{invoiceUuid}/payments` is read once through the shared `readPayments`. The matching `paymentUuid` is found, and its status is announced in the `StatusRegion` | `ReceiptScreen.tsx:62-73, 98-104` |
| **`readPayments` is strict on the flag since T121.** A payment without a boolean flag already fails that read, so the screen shows `receipt.statusFailed` | `InvoiceDetailScreen.tsx` (T121 D1) |
| **The flag is never raised live** | FU-T121-1. Every flagged case is built |

## 3 · The shape of the gap

The payment that the receipt view already holds has the flag. The view drops it, keeping only `state` and
`receiptUuid` for the status line.
