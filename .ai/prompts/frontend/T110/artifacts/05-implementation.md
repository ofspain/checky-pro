<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T110 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/invoices/paymentState.ts` | `REFRESH_INTERVAL_MS = 5000`, with why the stream cannot drive it (D1) |
| `features/invoices/InvoiceDetailScreen.tsx` | The one arrival effect now holds a numbered `read()` (D2). The first read keeps every old rule; a refresh that fails, 404s or is rejected by the reader keeps the last good view (D3). The interval runs only while the document is visible; `visibilitychange` re-reads and restarts it, or stops it; unmount stops it, removes the listener and drops late responses (D1). A refresh whose payments differ sets one "Payment status: …" line per changed or new payment in the existing `StatusRegion`, kept until the next change (D4). No `focus()` outside arrival (D5) |
| `i18n/catalogue.ts` | `invoice.paymentStatusChanged` |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | key pin, plus `invoice.paymentStatusChanged` |
| `auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` | **AC6's timer allowlist gains a justified row**: `InvoiceDetailScreen.tsx`, `setinterval`, count 2 (the call and its `ReturnType<typeof setInterval>` annotation, counted the way `RENEWAL_TIMEOUT_MS`'s are). The allowlist keeps timers off auth paths (L4 timing), and this one is on none. The case's title said "the **three** permitted modules", which is false at four. It is renamed to "the permitted modules" here and in the two suites that pin it (`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:605`, `resendVerificationAcknowledgementIsUniformAndNeedsNoSession.test.tsx:560`) |

**The scan did its job.** The first whole-suite run failed exactly AC6's two cases, on the new timer.

**Deviations:** none.

**Verified:** `tsc` 0, `oxlint` 0. Whole suite: see 06.
