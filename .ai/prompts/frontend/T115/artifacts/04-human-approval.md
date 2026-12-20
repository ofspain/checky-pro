<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T115 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): lock OQ-T115-1/2 (a); clarify 2.4, 2.5, 2.7 and 2.9 |
| **Owner items** | **OQ-T115-1 and OQ-T115-2, frozen as (a)** (the owner replied "kimi done" only; open to override) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | (a): the second read, matched on `paymentUuid`, worded by `statusKey` | **Accepted** (D1) |
| 2.2 | no payments read unless the receipt loaded | **Accepted** (D1) |
| 2.3 | (a): a held entry with a receipt links it | **Accepted** (D3) |
| 2.4 | the status as a labelled `FieldListItem` | **Amended.** A row inside the field list would make it more than the signed fields, and would move T114's sixteen pinned labels. **The status goes in the screen's live region instead**, as one line, "Payment status: {{status}}", so a hold that arrives is announced (D2) |
| 2.5 | a neutral line when the status cannot be known | **Accepted** (D2) |
| 2.6 | an exact match; the matched shape is validated | **Accepted**: the whole list goes through the invoice detail's strict `readPayments`, now exported. No match means the line reads failed (D1) |
| 2.7 | record each T114 pin that changes | **Accepted** (D4) |
| 2.8 | T112 untouched | **Accepted** |
| 2.9 | the census rows | **Accepted** |
| 2.10 | the fifteen fields unchanged | **Accepted**: T114's AC1 pins, unchanged, run over the held receipt too |
| 2.11 | no reason named | **Accepted** |
| 2.12 | out of scope | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **The second read:** once the receipt has loaded, and only then, `ReceiptScreen` reads `GET /api/v1/invoices/{receipt.invoiceUuid}/payments` once, through the strict `readPayments`, and takes the entry whose `paymentUuid` is the receipt's |
| D2 | **The status line, in the `StatusRegion`:** <ul><li>a match → `receipt.paymentStatus` "Payment status: {{status}}", with the status from `t(statusKey(state, receiptUuid))`: "On hold" for HELD with a receipt, "Attested" for ATTESTED;</li><li>a failed read, an unreadable body, a 404 or no match → `receipt.statusFailed` "The payment status could not be loaded.";</li><li>401 → nothing (the boundary).</li></ul> The fifteen fields show throughout |
| D3 | **The link:** `InvoiceDetailScreen` links when `(state === 'ATTESTED' \|\| state === 'HELD') && receiptUuid !== null`. A pre-attestation hold has no receipt, so it links nothing (T111, T112) |
| D4 | **T114 pins:** only "reads the receipt once … starts no timer" changes, to the two reads in order (the receipt, then its payments), with its other claims kept. Every other T114 case is unchanged |
| D5 | **Censuses:** a second `ReceiptScreen` reader row; the key pin gains `receipt.paymentStatus` and `receipt.statusFailed` |
