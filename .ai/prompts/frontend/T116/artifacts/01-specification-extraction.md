<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T116 · Phase 1 — Specification Extraction

## Business Rules
- **R34**: the receipt is shown.
- **R57** and **`agents.md:84-85`**: "Sensitive response bodies (account, token, receipt, evidence) are never cached".
- **`tasks.md:217`**: "never stored by the service worker or client storage".

## Locked Decisions
- **L17**: API routes are NetworkOnly.
- **L16**: sessionStorage holds only `state`, `nonce`, the code verifier and the return target.

## Files involved
**Test only.** `features/invoices/receiptNeverCachedClientSide.test.tsx`.

## Acceptance Criteria
1. **The service worker:** the receipt's two reads (`GET /api/v1/receipts/{uuid}` and `GET /api/v1/invoices/{uuid}/payments`)
   are NetworkOnly and not cacheable, by `apiRequestPolicy`.
2. **At run time:** across the attested receipt, the held receipt, and the path from the invoice detail through the
   link, these are never called:
   - `Storage.prototype.setItem`;
   - a stubbed `caches.open`;
   - a stubbed `indexedDB.open`.

   Both storages hold no receipt value afterwards. REACHED: the signature is on screen.
3. **In source:** no module under `features/invoices/` names `localStorage`, `sessionStorage`, `indexedDB`, `caches`,
   `cookieStore` or `document.cookie`, comments stripped. The scan is probed with a sentinel so it cannot pass over
   nothing.
4. The record.

## Open Questions
None. The HTTP cache is the server's `no-store` (00 §1).
