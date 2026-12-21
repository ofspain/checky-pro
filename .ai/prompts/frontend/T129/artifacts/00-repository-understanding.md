<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T129 · Phase 0 — Repository Understanding

**Read from source only**; Docker is down.

## 1 · The task

`tasks.md:239`: "An export request carries only the merchant's scope. Verifies `exportRequestScopedToMerchant`. Cites R36.
Blocked on Q2." Q2 is resolved.

## 2 · What exists

| Layer | Fact | Source |
|---|---|---|
| SPA | **nothing**: no export call, no file download anywhere in production code | grep of `frontend/src` |
| Endpoint | `GET /api/v1/exports/transactions?from&to[&format]`, MERCHANT only | `payments.yaml:128-161` |
| Scope | the token's `sub`; **no parameter names a merchant** | `ExportController.java`, `TransactionExportServiceIntegrationTest.java:110` |
| Range | both ends required, both inclusive, on `finalized_at`; `from` after `to` is a 400 | `TransactionExportRepository.java:48-49` |
| Rows | attested payments only; JSON by default, CSV with `format=csv` | contract |
| **Owner** | an export row carries **no merchant id**, so T128's check cannot be made here | `TransactionExportRow` |
| **Amounts** | base units beside `tokenDecimals`, **in the CSV too** | contract; `ExportController.toCsv` |

## 3 · Constraints found by searching the guards first

- **L14** fixes the route set and has no export route, so the export lives on the invoices screen, as the create form does.
- A plain link cannot work: the call needs the bearer, and a token never goes in a URL (`agents.md`, storage rules).
- `/api` is never cached by the service worker (`apiRequestPolicy.ts:35`).
- Six invoice suites pin **one** live region on the screen, so the export's lines go in the existing one.
- There is no date field primitive; `TextField` is `type="text"`.
- No guard forbids `Blob`, `createObjectURL` or an anchor made in code.
- The demo's CSP sets `default-src 'none'` (`Caddyfile:32`) for its own page. It is not the SPA's policy.
