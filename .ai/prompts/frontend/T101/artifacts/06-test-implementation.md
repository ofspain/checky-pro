<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T101 · Phase 6 — Test Implementation

**`features/invoices/overpaymentDiscrepancyShown.test.tsx`**, 27 cases. Its helpers are T100's, copied; its fixture is
the 2026-12-17 overpaid pair, verbatim. T100's suite keeps the reads, the readers, the failures and the route.

| AC | Cases | What |
|---|---|---|
| AC1 | 8 | the live case (every field in order, Paid 1.5, Over by 0.5, empty live region); seven exact cases (0 decimals, 2^53 neighbours, `2^256 − 1`, 30 digits, leading zeros), each also without Short by |
| AC2 | 15 | nine no-excess cases on an OVERPAID invoice, **equal** included (D3); five other invoice states beside the overpaid payment; a failed payments read |
| AC4 | 2 | an underpaid pair and an overpaid pair each show only their own line; an OVERPAID mark above an UNDERPAID invoice shows neither (D4) |
| AC5 | 2 | no key leaks; `tasks.md` |

AC3 is T100's suite, unchanged: **89 / 89**.

**First run: 27 / 27**; the big expected values were recomputed independently (05 §3). Phase 7 measures the rest.
