<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T102 · Phase 6 — Test Implementation

## 1 · Suite

`features/invoices/expiredInvoiceShownAsExpired.test.tsx`: **20 cases**, measured from the verbose run: **AC1 3, AC2 6,
AC3 7, AC4 2, AC5 2**. The render and request helpers are T101's, verbatim; the list reader is T98's.

| AC | Cases |
|---|---|
| AC1 | the live EXPIRED body on the detail screen and in the list reads "Expired" and nowhere "Open"; beside an OPEN invoice in the list, each reads its own |
| AC2 | under `vi.useFakeTimers({ toFake: ['Date'] })`: OPEN a year past `expiresAt` reads Open (detail, with Pay to; list); EXPIRED a year before reads Expired (detail, no Pay to; list); the EXPIRED detail fields are identical under both clocks; a comment-stripped scan of both screens for clock reads, its pattern proven on two sentinels and its stripper on a third |
| AC3 | the live EXPIRED body shows no Pay to, and its address is nowhere in the text; OPEN, PAID, UNDERPAID, OVERPAID and HELD each keep it; a failed payments read does not bring it back |
| AC4 | the EXPIRED screen equals the OPEN screen minus Pay to, with only the state word changed; the live EXPIRED label order and values |
| AC5 | no key leak; `tasks.md` records T102 |

## 2 · Gates

Named **20 / 20**; whole **3496 / 3496**, 86 files (3476 + 20); `tsc` 0; `oxlint` 0. No older suite edited.
