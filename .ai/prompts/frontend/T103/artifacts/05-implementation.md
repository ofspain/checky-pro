<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T103 · Phase 5 — Implementation

## 1 · Changed

| File | Change |
|---|---|
| `features/invoices/invoiceId.ts` (new) | `isInvoiceId(id)` = `id === id.trim() && isValidUuid(id)` (D2) |
| `features/invoices/InvoiceDetailScreen.tsx` | its inline check becomes `isInvoiceId(id)`; the `isValidUuid` import goes. Behaviour unchanged (T100's suite green) |
| `features/invoices/InvoicesScreen.tsx` | each row is a `Fragment` holding its `FieldList` and, when `isInvoiceId(invoice.invoiceUuid)`, a `TextLink` to `/${INVOICE_DETAIL_PATH.replace(':id', id)}` reading `invoices.viewLabel`. `INVOICE_DETAIL_PATH` is read at render, not at module scope (FU-T37-2) |
| `i18n/catalogue.ts` | `invoices.viewLabel` "View invoice" |

`EntryList` wraps each child in one `li` (`Children.map` does not enter a `Fragment`), so a row's `li` holds its `dl`
then its `a`.

## 2 · Deviations

None.

## 3 · Older suites edited

| Suite | Change | Why |
|---|---|---|
| `invoiceListShowsStatesAndDecimalStringAmounts` | `bannerLinks` and the banner `href` read `header a`, not every `a`; the `invoices` key count 18 → 19 | the rows now hold links too, so "every link on the screen" stopped meaning "the banner's". The case still asserts the banner's exact links |
| `screensRenderThroughDesignSystemPrimitivesOnly` | key pin +`invoices.viewLabel` | the one new key (D7) |

No per-screen primitive list needed `TextLink` added; the whole suite says so.
