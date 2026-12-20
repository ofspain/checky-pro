<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T121 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:225`: "A flagged payment shows the warning. Verifies `addressPoisoningFlagShowsWarningOnPaymentAndReceipt`.
Cites R55." The restatement is `tasks.md:183`: "`addressPoisoningFlag` on the payment; the receipt view takes the flag
from its payment". **T122 is the receipt half.** This task is the payment entry on the invoice detail.

## 2 · The flag, end to end (measured)

| Link | Measured |
|---|---|
| contract | `PaymentResponse.addressPoisoningFlag`: a **required** boolean (`payments.yaml:360, 393-395`), "True when the sender resembles an address seen before (payment-service R16)" |
| payment-service | it persists the flag **from `chain.tx.finalized` only** (`PaymentService.java:265, 295`; `ChainTxFinalized` is the only consumer DTO carrying it). Before FINALIZED the flag is always false |
| crypto-service | `AddressPoisoningDetector` exists, but **nothing calls it.** Its own header says it is "the pure comparison algorithm only… L9 is not fully satisfied by this class alone". `TxLifecyclePublisher.finalized`'s payload carries **no** flag |
| live data | `payments.payments`: **18 rows, all `address_poisoning_flag = f`** |

**FU-T121-1 (backend):** no flag is ever raised. crypto-service R17/L9 is unmet: the detector is unwired, and
`chain.tx.finalized` omits the flag. Every flagged case in this task is therefore **built**, and labelled so. Per
standing practice the defect is recorded and left alone.

## 3 · Where it lands

- `InvoiceDetailScreen.tsx`:
  - `readPayments` does not read the flag today;
  - `PaymentEntry` renders the status, the count, "moved back", the receipt link and the steps.
- **There is no warning primitive** in `app/ui` (26 primitives). `Text` and `FieldListItem` are the ones in reach, and
  adding a primitive is the cost the design-system layer makes a task justify (`Banner.tsx` header).
