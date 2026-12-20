<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T112 · Phase 0 — Repository Understanding

## 1 · Where it lands

**The SPA renders no receipt anywhere yet.**
- `receipts/:id` is declared in the routes (`routes.tsx:153`, L14), but its element is a later task's.
- The invoice detail's payment entry shows status words, steps and the move back. Nothing else from the payment
  reaches it.
- T111 reads `receiptUuid` only to choose HELD's words.
- No `/api/v1/receipts/…` request is sent from any screen.

**So R33's prohibition holds today trivially.** T114 builds the receipt view at ATTESTED, and the view will need
`receiptUuid`. T112's suite is the guard that view must pass: no receipt before ATTESTED.

## 2 · The contract

`receiptUuid` is "Null until attested" (`payments.yaml:420`). The receipt itself is
`GET /api/v1/receipts/{receiptUuid}` (`:103`). A pre-ATTESTED body with a `receiptUuid` would break the contract, but
the SPA must not trust that. R33's rule is the payment's **state**, not the field's presence.

## 3 · Live evidence

The live bodies already captured cover every pre-ATTESTED state the server produces:
- SEEN and FINALIZED, from T105;
- WATCHING after a reorg, from T106;
- HELD before attestation, from T108.

CREATED and CONFIRMING are not produced live (FU-T105-1). Their bodies are built and labelled.
