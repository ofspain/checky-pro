<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T129 · Phase 6 — Implementation Notes

## 1 · Production

| File | Change |
|---|---|
| `features/invoices/ExportForm.tsx` | **new**: two UTC days, one `GET /api/v1/exports/transactions`, the file saved as sent |
| `features/invoices/InvoicesScreen.tsx` | renders the form after the create form; its three lines join the one live region |
| `i18n/catalogue.ts` | nine keys under `export` |

**One deviation from D4.** The form has no 401 branch. Measured: with the branch removed every case still passed, because
the boundary leaves the screen first. Keeping it could leave "Preparing…" up for good if a 401 ever came back without the
screen being left. A 401 that does not leave now reads "failed".

## 2 · Tests

- **New:** `features/invoices/exportRequestScopedToMerchant.test.tsx`, **33 cases**: AC1 3, AC2 11, AC3 3, AC4 15, AC5 1.
- **Inventories, measured by running the whole suite:** the form table (17), the render sites (28) and their union (54), the
  call census, sign-out's module-scope list (`ExportForm` 1, `InvoicesScreen` 3), the catalogue keys (+9), and three suites
  that quote the counts. No behavioural assertion changed.

## 3 · Checks

| Check | Result |
|---|---|
| Whole suite (two shards) | **3949/3949**, 111 files: 3916 + 33 |
| `tsc` / `oxlint` | 0 / 0 |
| **The save step in real Chrome** (headless, throwaway profile) | `save()` lifted from the source: the file arrived byte for byte, BOM, CRLF and a non-UTF-8 byte included, under its name, with the URL revoked straight after the click |
| Other browsers; the live endpoint | **not checked**. Docker is down |
