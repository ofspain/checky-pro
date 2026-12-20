<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T116 · Phase 0 — Repository Understanding

## 1 · What already holds it

| Surface | Evidence |
|---|---|
| **The service worker** | `pwa/apiRequestPolicy.ts` makes every `/api` request NetworkOnly (L17). T11's `serviceWorkerNeverCachesApiResponses.test.ts:172` already lists `/api/v1/receipts/<uuid>` among the paths never cached, and `:311` pins `agents.md:85`'s "receipt … never cached" |
| **Client storage** | outside tests, the only modules naming a storage API are L16's auth modules: `auth/returnTarget.ts`, `authorizeRequest.ts`, `CallbackScreen.tsx`, `codeExchange.ts` and `idTokenNonce.ts` (measured by grep). The receipt view (T114, T115) keeps the receipt in component state only |
| **The HTTP cache** | the server forbids it. Measured live on 2026-12-20, `GET /api/v1/receipts/{uuid}` and `GET …/payments` both answer `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, with `Pragma: no-cache` and `Expires: 0`. That is outside the SPA's control, and recorded here |

## 2 · What nothing asserts

**No case watches a receipt actually being shown and checks that nothing was stored.**
- T11 classifies paths. It never renders a receipt.
- The token-storage suite watches tokens, not receipts.
- And the payments path that T115 now reads is not in T11's receipt row.

**So T116 is test-only:**
- it renders the receipt view, attested and held, and the path to it from the invoice, with every storage surface
  spied;
- it checks that the receipt's two reads are classified NetworkOnly;
- it checks that no module in `features/invoices/` names a storage API.
