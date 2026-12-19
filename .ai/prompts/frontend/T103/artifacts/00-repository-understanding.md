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

## 4 · The live list body, verbatim (the suite's fixture)

```json
[
  {
    "invoiceUuid": "56a4e01a-b7b4-453b-a557-fd2c998439e8",
    "merchantAccountUuid": "192325f3-07c7-4b6f-8dc3-37ebce15648e",
    "chain": "ETHEREUM",
    "tokenContractAddress": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    "tokenDecimals": 6,
    "amount": "2000000",
    "payToAddress": "0xC764dF74617b68B55655d2B87C7330D83d178614",
    "reference": null,
    "state": "OPEN",
    "expiresAt": "2026-12-19T12:21:03.700422Z",
    "createdAt": "2026-12-19T11:21:03.746292Z",
    "updatedAt": "2026-12-19T11:21:03.746292Z"
  },
  {
    "invoiceUuid": "b7963fcb-5ab5-45a9-8281-21fd446acab5",
    "merchantAccountUuid": "192325f3-07c7-4b6f-8dc3-37ebce15648e",
    "chain": "ETHEREUM",
    "tokenContractAddress": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    "tokenDecimals": 6,
    "amount": "1000000",
    "payToAddress": "0xC5dD26f0a2184DaDc98a86B14555eBd6Ec0BC8f8",
    "reference": "t103-first",
    "state": "OPEN",
    "expiresAt": "2026-12-19T12:21:02.550314Z",
    "createdAt": "2026-12-19T11:21:03.506183Z",
    "updatedAt": "2026-12-19T11:21:03.506183Z"
  }
]
```

Both invoices' payments reads returned `[]`; each detail read returned its list item, byte for byte.
