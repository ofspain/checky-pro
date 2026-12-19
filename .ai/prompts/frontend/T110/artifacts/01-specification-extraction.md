<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T110 · Phase 1 — Specification Extraction

## Business Rules
- **R32:** the current state shown truthfully.
- **`tasks.md:208`:** a state change appears without a page reload.

## Locked Decisions
- **L6:** the generated client for every call; the stream is R59's exception.
- **L8.**
- **L11.**

## Files involved
`InvoiceDetailScreen.tsx`. New: the named suite `paymentStateUpdatesWithoutReload` (`package.md:244`).

## Acceptance Criteria
1. While the detail screen is open, a payment's state change on the server appears on the screen with no reload.
2. The invoice's state follows with it (00 §3).
3. No re-reading continues after the screen is left.

## Open Questions
- **OQ-T110-1 (owner):** the mechanism and its cadence. See 02.
- **OQ-T110-2 (owner):** whether a change is announced to assistive technology. See 02.
