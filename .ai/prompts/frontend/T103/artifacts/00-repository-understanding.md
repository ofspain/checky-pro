<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T103 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T103 — Invoice detail from list (R31) |
| **Statement** | *"Invoice detail from list. Selecting a list row opens its detail view. Verifies `invoiceDetailOpensFromList`. Cites R31. Blocked on Q2."* (`tasks.md:198`) |
| **Unblocked** | `tasks.md:171-174`: "Blocked on Q2" is stale |
| **Builds on** | T98 (the list), T100-T102 (the detail screen at `/app/invoices/:id`) |

## 1 · What exists

| Piece | State |
|---|---|
| `InvoicesScreen.tsx` | one `FieldList` per invoice inside an `EntryList` (each child wrapped in an `li`); **no link**. Its reader checks `invoiceUuid` is a string only |
| `InvoiceDetailScreen.tsx` | reads `:id`; refuses one that is padded or not a UUID (`id === id.trim() && isValidUuid(id)`) and sends nothing; focuses its heading on arrival |
| `app/ui/TextLink.tsx` | the in-app link primitive: react-router's `<Link to>`, no `href` prop, already used by the banner (`AuthenticatedLayout.tsx:96-97`) |
| `features/admin/accountUuid.ts` | `isValidUuid` **trims before testing**, so a padded UUID passes it alone |
| `INVOICE_DETAIL_PATH` | `'invoices/:id'` (`routes.tsx:139`) |

## 2 · Measured (2026-12-19)

| Step | Result |
|---|---|
| two invoices created on the local stack, then `GET /api/v1/invoices` | 200, both, newest first; each item is the **full** invoice body, the same as `GET /invoices/{uuid}`; ids lower-case v4 (`56a4e01a-…`, `b7963fcb-…`); one `reference: null` |
| `resolvePath('/invoices/' + id)` (react-router) | `../admin` → **`/admin`**; `a/b` → `/invoices/a/b`; `?x=1` → `/invoices/` with a search; `#h` → `/invoices/` with a hash. An id built into `to` unchecked can **leave the invoices area** |

## 3 · Unknowns

| # | |
|---|---|
| U1 | The link's words, and whether every row's link may read the same |
| U2 | What a row whose id is not a UUID gets: no link, or a failed read |
