<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T103 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until 2.1 (link context) and 2.2 (shared validation) are resolved" |
| **Owner items** | none new; OQ-T98-7 still open |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | Repeated "View invoice" needs programmatic context | **Accepted** (D3). Its heading cites 2.4.9; that is **AAA**, not this project's bar (`agents.md:94-97`, AA). 2.4.4 (AA) names "the same list item" as programmatically determined context, which `EntryList` gives (`<li>` per row, `EntryList.tsx:17`). A case pins the link inside the same `li` as that row's reference, state and amount |
| 2.2 | Share the id check | **Accepted** (D2): `isInvoiceId` in `features/invoices/invoiceId.ts`, imported by both screens. The detail screen's inline check moves there unchanged |
| 2.3 | Explicit bad-id fixtures | **Accepted** (D4), with one correction: **a number is not a no-link case**. The reader already fails the whole read for a non-string `invoiceUuid` (`InvoicesScreen.tsx:50`, T98 D6), and T98's suite owns that |
| 2.4 | Build `to` from the route constant | **Accepted** (D1): `INVOICE_DETAIL_PATH`, read at render time, as `AuthenticatedLayout.tsx:96` and `ApiKeysScreen.tsx` do. A module-scope read through the routes cycle is the FU-T37-2 hazard; render-time is safe |
| 2.5 | Test focus after navigation | **Already AC2**; made a case (D5) |
| 2.6 | T98's suite must still pass | **Already AC4**; the whole suite is the gate, pins moved by exactly the one key and the one primitive |
| 2.7 | Test Enter, with `userEvent` | **Partly accepted** (D5). `@testing-library/user-event` is **not a dependency** (`package.json`), and jsdom never turns Enter on an `<a>` into a click, so a keydown would prove nothing (the `click-moves-no-focus` lesson again). What makes Enter work in a browser is a native `<a>` with an `href` that takes focus. D5 pins exactly that, then focuses the link and activates it |
| 2.8 | "Blocked on Q2" | **Already resolved, and recorded in 00's header** (`tasks.md:171-174`) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **Each row whose id passes D2 gets `<TextLink to={'/' + INVOICE_DETAIL_PATH.replace(':id', id)}>` "View invoice"** (`invoices.viewLabel`), after that row's `FieldList` and inside its `li`. Read at render time. The reader is unchanged |
| D2 | **`isInvoiceId(id: string): boolean`** = `id === id.trim() && isValidUuid(id)`, in `features/invoices/invoiceId.ts`. `InvoiceDetailScreen` imports it in place of its inline expression; `InvoicesScreen` imports it for D1 |
| D3 | **Context (2.1):** the link sits in the same `li` as its row's reference, state and amount; a case asserts it. No `aria-label` (the primitive has none, and visible text plus context meets 2.4.4) |
| D4 | **No link, fields still shown, read not failed** for: the live UUID padded at each end; a group missing; one character extra; a non-UUID string (`../admin`); an empty string. Beside them a valid row keeps its link |
| D5 | **Opening:** from the live two-invoice list, each link's `href` is `/app/invoices/<its id>`; each is a native `<a href>`; focusing it makes it `document.activeElement`; activating it lands on that invoice's detail screen, sends the two detail reads for that id only, shows that invoice's reference, and focuses the detail heading |
| D6 | **Fixture:** the live list measured on 2026-12-19 (00 §4), verbatim; each detail read answers with its list item (measured equal) and payments `[]` |
| D7 | Named suite `features/invoices/invoiceDetailOpensFromList.test.tsx`; `tasks.md` records T103. Pins moved: the `invoices` key count +1 and the primitives key pin +`invoices.viewLabel`; any per-screen primitive list +`TextLink` |
