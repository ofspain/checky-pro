<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T103 · Phase 6 — Test Implementation

## 1 · Suite

`features/invoices/invoiceDetailOpensFromList.test.tsx`: **17 cases**, measured from the verbose run: **AC1 3, AC2 3,
AC3 8, AC4 1, AC5 2**. Render helpers are T102's, verbatim; the fixture is the live list (00 §4).

| AC | Cases |
|---|---|
| AC1 | each live row holds one "View invoice" link to its own `/app/invoices/<id>`, in server order; the link is in the row's `li`, beside (not inside) its `dl`, with that row's reference, state and amount; each is a native `<a href>`, no role, no tabindex, `tabIndex` 0 |
| AC2 | each live row: focus (asserted `activeElement`), activate, land on its detail path, its heading focused, its reference, amount and Pay to shown, and exactly the list read plus that id's two reads; an upper-case UUID is linked as sent |
| AC3 | six bad ids (padded before, after, a group missing, a character extra, `../admin`, empty): the row shows, no link, the read does not fail, the valid row keeps its link, every link matches `/app/invoices/<36 chars>`; `isInvoiceId` on eight bad and two good values; both screens import it and neither names `isValidUuid` |
| AC4 | each row's six labels in T98's order, then the link: the `li`'s children are `DL`, `A` |
| AC5 | no key leak; `tasks.md` records T103 |

**Enter (04 §1, 2.7):** jsdom does not activate an `<a>` on Enter and `user-event` is not a dependency, so the suite
pins what makes Enter work in a browser (a native, focusable `<a href>` that holds focus) and then activates it.

## 2 · Gates

Named **17 / 17**; whole **3513 / 3513**, 87 files (3496 + 17); `tsc` 0; `oxlint` 0.
