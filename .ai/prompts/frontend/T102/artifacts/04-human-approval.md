<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T102 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T102-1 is owner-resolved and 2.2 and 2.6 are folded in" |
| **Owner items** | **OQ-T102-1** (hide "Pay to" on EXPIRED): frozen as proposed, **open to override**; OQ-T98-7 still open |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | OQ-T102-1 needs the owner's choice | **Frozen as proposed, open to override**, as OQ-T100-1 was. It was put to the owner with the measured dead-end payment when Phases 0-2 were reported. An override to "keep it, with a warning" adds one catalogue key and changes AC3's case only |
| 2.2 | Two explicit clock cases | **Accepted** (D3); they were AC2's text already, now each is a case |
| 2.3 | A list case on the live EXPIRED body | **Accepted** (D4). T98's case pins the word from a hand-built body; T102's uses the measured one |
| 2.4 | State why the other states keep the address | **Already in 02's Constraints**; restated in D2 with OPEN added |
| 2.5 | Audit older suites for "Pay to" on EXPIRED | **Done, none.** Every "Pay to" assertion is on the live UNDERPAID or OVERPAID body (`underpaymentDiscrepancyShown.test.tsx:263-275, 296-305`, `overpaymentDiscrepancyShown.test.tsx:218-224`); the EXPIRED rows in both suites assert the state and absences only. No older suite is edited |
| 2.6 | Prove the screen ignores the clock | **Accepted** (D5): fixed fake clocks on either side of `expiresAt`, plus a comment-stripped source scan of both screens for `Date.now`, `new Date` and `performance.now` |
| 2.7 | "Blocked on Q2" | **Already resolved, and recorded in 00's header** (`tasks.md:171-174`) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **The state word comes from the body only**, through T98's `STATE_KEYS`. No change to either screen's state rendering |
| D2 | **"Pay to" is omitted when, and only when, `invoice.state === 'EXPIRED'`.** OPEN keeps it (the address is watched); PAID, UNDERPAID, OVERPAID and HELD keep it (reconciliation). Every other field is unchanged for EXPIRED. No new key |
| D3 | **Clock cases (AC2):** an OPEN body whose `expiresAt` has passed reads "Open" and shows "Pay to"; an EXPIRED body whose `expiresAt` is in the future reads "Expired" and shows no "Pay to" |
| D4 | **Fixture:** the EXPIRED invoice measured on 2026-12-17 (`b354515b-…`, 2.0 at 6 decimals, payments `[]`), verbatim, rendered in the list and on the detail screen. Its `expiresAt` precedes `createdAt` because it was moved by hand (00 §2); nothing compares them |
| D5 | **No clock:** the detail case runs under `vi.setSystemTime` set a year before and a year after `expiresAt`, with identical output; a comment-stripped scan of `InvoicesScreen.tsx` and `InvoiceDetailScreen.tsx` finds no `Date.now`, `new Date` or `performance.now`, its selector proven live on a sentinel string |
| D6 | Named suite `features/invoices/expiredInvoiceShownAsExpired.test.tsx`; `tasks.md` records T102. Only `InvoiceDetailScreen.tsx` changes in production |
