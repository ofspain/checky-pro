<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T121 · Phase 5 — Implementation

| File | Change |
|---|---|
| `InvoiceDetailScreen.tsx` | **D1:** `Payment.addressPoisoningFlag`; `readPayments` requires a boolean. **D2:** when it is true, `PaymentEntry` renders `<Text>{t('invoice.addressPoisoningWarning')}</Text>` before its field list. **D3:** nothing else reads an address |
| `i18n/catalogue.ts` | `invoice.addressPoisoningWarning`, the OQ-T121-1 (a) copy verbatim |
| key pin | gains the key |

**Existing pins, MEASURED (Phase 4, 2.4):** the whole-suite run after the change was **3770/3770, with no failure**.
Every live and built fixture in T105-T120 already carries `addressPoisoningFlag: false` (the contract requires it), so
no entry changed shape. **No pin was touched.**
