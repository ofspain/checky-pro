<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T122 · Phase 1 — Specification Extraction

## Business Rules
- **R55**: the receipt view shows the warning when the payment carries the flag. **"The same warning"**
  (`tasks.md:226`): the T121 copy, `invoice.addressPoisoningWarning`, verbatim.
- **T115 D1**: the receipt's payment is read once, from its own invoice.

## Locked Decisions
- **L8**: the server's value.
- **The signed receipt is unchanged:** the warning is about the payment, not a receipt field, so it is never listed
  among the 16 signed fields.

## Files involved
**Production:** `ReceiptScreen.tsx`.

**Test:** `addressPoisoningWarningOnReceipt.test.tsx`.

## Acceptance Criteria (proposed)
1. **A flagged payment's receipt shows the warning**, the T121 copy exactly, for an ATTESTED and a HELD payment (built,
   FU-T121-1).
2. **An unflagged payment's receipt shows none** (the live receipt). REACHED: the status line first.
3. **Where (OQ-T122-1):** inside the `StatusRegion`, after the status line, so it is announced.
4. **When the payment cannot be read, no warning is claimed either way.** The existing "The payment status could not be
   loaded." stands alone (OQ-T122-2).
5. **The 16 signed fields are unchanged**, and the warning is not one of them.
6. **The flag is that payment's own.** When the invoice has two payments, only the receipt's own payment's flag counts.
7. The record.

## Open Questions
- **OQ-T122-1 (owner): where the warning goes.**
  - **(a)** In the `StatusRegion`, after the status line, so it is announced. It arrives with a second, later read, so a
    line outside the region could appear unannounced.
  - **(b)** A plain `Text` line between the region and the fields, not announced, matching T121's placement.

  **(a) is proposed.**
- **OQ-T122-2 (owner): an unreadable payment.**
  - **(a)** The existing failure line alone. It already says the payment could not be loaded, which covers its flag.
  - **(b)** An extra line: "Whether the sender's address was flagged could not be checked."

  **(a) is proposed.** It adds no copy, and claims nothing.
