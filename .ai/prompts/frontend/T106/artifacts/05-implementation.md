<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T106 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx` | `Payment` gains `reorgedAt`. `readPayments` reads it as absent or null → `null`, a string → kept, anything else fails the whole read (D2). `PaymentEntry` takes `reorgedAt`; when it is a string, whatever the state, it adds one `FieldListItem` "Moved back by a chain reorganisation" holding a `Timestamp` (D1, D3). The path is unchanged |
| `i18n/catalogue.ts` | `invoice.movedBackLabel` |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | key pin + `invoice.movedBackLabel` |

**Deviations:** none.

**Older suites:** only the key pin. T105's suite is green unedited (D5): no T105 fixture is reorged, so its
`statusOf` check (an entry's `dt`s are exactly `["Status"]`) still holds.

**Verified:** `tsc` 0, `oxlint` 0, whole suite **3610/3610**.
