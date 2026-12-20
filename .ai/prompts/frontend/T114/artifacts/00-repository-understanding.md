<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T114 · Phase 0 — Repository Understanding

## 1 · Where it lands

**No receipt UI exists.**
- `receipts/:id` has been declared since task 40 (`routes.tsx:153`), but it has no element: `routes.tsx:240` returns a bare
  `{ path }`.
- It is the target of the `receipt.issued` email link (`design.md:147-148`).
- An ATTESTED payment's entry shows "Attested" and its steps. Its `receiptUuid` is read (T111) and is otherwise unused.
- T112's suite is the guard this task must pass: nothing before ATTESTED.

**To mirror:**
- `InvoiceDetailRoute`: a MERCHANT gate, and anyone else is sent home.
- `InvoiceDetailScreen`: an id check before any request; the states loading, loaded, notFound and failed; a strict reader.
- `amount.ts` `scaleBaseUnits` for R37.

## 2 · The contract

`GET /api/v1/receipts/{receiptUuid}` (`payments.yaml:103`) returns the `ReceiptResponse` (`:305`).
- It has 15 required fields, "in the same order as the canonical JSON that was signed".
- Another merchant's receipt is a **404, never 403**, exactly like an unknown receipt.

## 3 · Live evidence (2026-12-20)

The T105 merchant signed in again through `smoke.sign_in` with its TOTP.

The verbatim 200 for the T105 ATTESTED payment's receipt:

```json
{"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"}
```

| Read | Result |
|---|---|
| An unknown uuid | **404** `{"type":"https://checky.pro/problems/not-found","title":"Receipt not found","status":404,"instance":…}` |
| Another merchant's receipt (`be79f08d…`) | **the identical 404**, `instance` aside |

**Not captured:** a new payment through to ATTESTED. Anvil has lost MockUSDC's code at the token address (`eth_getCode` →
`0x`), so a transfer emits no event and is never seen. The existing T105 attestation is the live evidence. Repairing
the local chain is outside this task.
