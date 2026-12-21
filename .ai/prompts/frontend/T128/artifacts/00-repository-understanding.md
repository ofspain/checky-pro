<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T128 · Phase 0 — Repository Understanding

**Read from source only.** Docker is down after the 2026-12-21 crash, so nothing here was measured live.

## 1 · The task

`tasks.md:238`: "History shows only the signed-in merchant's data. Verifies `merchantSeesOnlyOwnHistory`. Cites R36.
Blocked on Q2."

- **Q2 is resolved** (`requirements.md:111`, `tasks.md:171-172`).
- **"History" is the invoice list** (`tasks.md:186`: "128–133 …: the invoice list and `GET /api/v1/exports/transactions`").
  The export is T129's; amounts are T130-T133's.

## 2 · What exists

| Layer | Fact | Source |
|---|---|---|
| Contract | `GET /api/v1/invoices` takes **no parameter**; "Every invoice owned by the caller" | `payments.yaml:36-49` |
| Server | the owner is the token's `sub`; the query filters on it | `InvoiceController.java:96-101`, `InvoiceService.java:81` |
| Server tests | `shouldReturnOnlyCallersOwnInvoicesFromList`, in the service and the controller | `InvoiceServiceReadTest.java:74`, `InvoiceControllerTest.java:357` |
| SPA request | one GET, no query, the tab's bearer: **already pinned** | T98 AC1 |
| SPA route | MERCHANT only | `InvoicesRoute.tsx`, T98 AC1 |

## 3 · The gap

Every `InvoiceResponse` carries a **required `merchantAccountUuid`**. On the server it is always the creator's `sub`.
**`readInvoices` (`InvoicesScreen.tsx`) does not read it.** If a response ever held another merchant's invoice, the SPA
would show it.

R36 puts the duty on the SPA: "the SPA SHALL show only that merchant's data". With a mocked server, a test of that
sentence can fail only if the SPA checks something.
