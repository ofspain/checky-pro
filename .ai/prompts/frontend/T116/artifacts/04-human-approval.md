<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T116 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): freeze after 2.1-2.4 |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | cite T11's row, and classify both reads | **Accepted** (D1). T11's receipt row is read at test time, so the citation cannot go stale |
| 2.2 | spies installed before render, in `beforeEach` | **Accepted** (D2) |
| 2.3 | the stubs asserted reachable | **Accepted** (D2) |
| 2.4 | production files only | **Accepted** (D3) |
| 2.5 | a sentinel | **Accepted, not as a production comment.** The scan strips comments, so a sentinel comment would be invisible to it by construction. Instead, the scan must **read `ReceiptScreen.tsx`'s real code** (`export function ReceiptScreen` survives stripping), and the same pattern must **hit a synthetic violation** (D3) |
| 2.6 | strip comments, keep strings | **Accepted** (D3) |
| 2.7 | the invoice-detail path | **Accepted** (D2) |
| 2.8 | a hit is a production bug | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **AC1:** `isNetworkOnlyRequest` is true, and `isCacheableRequest` false, for both reads' URLs. T11's file still holds its `['receipt', '/api/v1/receipts/` row |
| D2 | **AC2:** `beforeEach` stubs `caches` and `indexedDB`, each with an `open` spy, and spies `Storage.prototype.setItem`, before any render; the stubs are asserted present. Three cases: <ul><li>the attested receipt;</li><li>the held receipt;</li><li>the invoice detail → its link → the receipt.</li></ul> Each asserts REACHED (the signature is on screen), then: no `setItem`, no `caches.open`, no `indexedDB.open`, and neither storage holds the signature, the receipt uuid or the tx hash |
| D3 | **AC3:** every non-test `.ts`/`.tsx` under `features/invoices/`, comments stripped (strings kept). The pattern is `localStorage\|sessionStorage\|indexedDB\|caches\.\|cookieStore\|document\.cookie`. There are no hits; `ReceiptScreen.tsx` is among the files and its stripped code still holds `export function ReceiptScreen`; and the pattern hits a synthetic `localStorage.setItem('r', receipt)` |
| D4 | The record; no production change |
