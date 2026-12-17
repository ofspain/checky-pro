<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T102 · Phase 2 — Task Implementation Brief

## Task

**T102 — Expired invoice** (`tasks.md:197`, R31).

## Purpose

A merchant sees an expired invoice as expired, and is not handed an address the platform no longer watches.

## Scope

**In:** the named suite (AC1-AC5), using the live EXPIRED body; the detail screen omits "Pay to" for EXPIRED. **Out:**
any client-side expiry from the clock (OQ-T102-2); refetching (T110); the list's link to the detail (T103).

## Files to Create

`features/invoices/expiredInvoiceShownAsExpired.test.tsx`.

## Files to Modify

`features/invoices/InvoiceDetailScreen.tsx` (one condition on the "Pay to" row).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; `InvoicesScreen.tsx` (it already reads EXPIRED as "Expired" and shows no
address); `catalogue.ts` (no new key); T98's and T100's suites unless a case asserts "Pay to" on an EXPIRED invoice.

## Constraints

- The state comes from the body only; no `Date.now()` and no comparison with `expiresAt`.
- The condition reads `invoice.state === 'EXPIRED'`, not "not OPEN": PAID, UNDERPAID, OVERPAID and HELD keep the
  address, because a merchant reconciling a payment needs it.

## Open Questions

OQ-T102-1 (owner, at Phase 4), OQ-T102-2, OQ-T102-3 for Kimi. Nothing blocks.
