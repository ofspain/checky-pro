<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T105 · Phase 5 — Implementation

## 1 · Changed

| File | Change |
|---|---|
| `app/ui/StepList.tsx` (new) | `<ol aria-label>` of `<li>`s. `current` puts `aria-current="step"` and `font-semibold` on that item only (D2, D3); `list-decimal` makes the order visible |
| `app/ui/index.ts` | exports it |
| `features/invoices/paymentState.ts` (new) | `PAYMENT_STATES` (seven), `FORWARD_PATH` (six, `agents.md:73` order), `isPaymentState`, `STEP_KEYS`, `STATUS_KEYS` (FINALIZED → `finalizedStatus`, HELD → `held`) (D1, D5) |
| `features/invoices/InvoiceDetailScreen.tsx` | `readPayments` also requires a string `paymentUuid` and an `isPaymentState` `state`, else the whole read fails, as before (D1). Under the invoice's fields, when payments are loaded and non-empty: an `EntryList` "Payments", one `PaymentEntry` each (a "Status" item, then, off HELD, a "Verification steps" `StepList` over the six names with the current index) (D4). Nothing else changes (D6) |
| `i18n/catalogue.ts` | `invoice.paymentsLabel`, `paymentStateLabel`, `paymentStepsLabel`; `paymentState.*`, 8 keys (D5) |

## 2 · Deviations

None.

## 3 · Older suites edited

| Suite | Change | Why |
|---|---|---|
| `underpaymentDiscrepancyShown`, `overpaymentDiscrepancyShown` | `fieldLists` reads `main > dl`, not every `dl` | each payment entry carries its own `dl` inside the payments `li`. The invoice's is the one directly in the screen. The "one field list" assertion stays as strict as it was |
| `screensRenderThroughDesignSystemPrimitivesOnly` | PRIMITIVES +StepList (25→26, sorted); bearers 24→25; ELEMENT_COUNT_EXCEPTIONS +StepList at 2 (12→13); REQUIRED_UTILITIES `text-step-0 text-text list-decimal`; ref map `OL`, mounted in the ref case; union 50→51; key pin +11 | one new primitive. `InvoiceDetailScreen` was already a render site |
| `homeRoute…`, `unauthenticatedRoutes…`, `registration…` | the quoted text: union `fifty-one').toBe(51)`, primitives `toHaveLength(26)` | they read the design suite as text |

## 4 · Verified

`tsc` 0, `oxlint` 0, whole suite **3588/3588** (3587 + 1: `it.each(PRIMITIVES)` gains StepList; it is not focusable).
