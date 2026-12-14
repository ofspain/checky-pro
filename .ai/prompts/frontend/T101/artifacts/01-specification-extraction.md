<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T101 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the SPA SHALL show under- and overpayment discrepancies |
| L7, `agents.md:70-72` | exact; string or bigint shifting; every display scaled |
| T100 D3-D5 | the strict conditions, the payments-failure line, the readers: unchanged |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **An OVERPAID invoice shows "Paid" (the payment's amount) and "Over by" (payment − invoice)**, scaled by the invoice's decimals, exact. Shown only when the invoice is OVERPAID and exactly one payment carries `amountDiscrepancy: "OVERPAID"`, a digit-string amount, the invoice's decimals, and an amount **strictly greater** than the invoice's |
| AC2 | Otherwise no excess line and no guess: none, two, unmarked, UNDERPAID-marked, a null amount, other decimals, equal, less |
| AC3 | The underpaid path is unchanged: T100's suite passes as it stands, apart from its OVERPAID-invoice case (§3) |
| AC4 | Never both: Short by and Over by cannot appear together |
| AC5 | Copy from the catalogue; no key leaks; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| OQ-T101-1 | **Generalise `shortfallOf` into one `discrepancyOf`** returning `{ kind: 'short' | 'over', paid, difference }`, so one set of conditions serves both directions |
| OQ-T101-2 | **T100's "OVERPAID reads by its name, and shows no shortfall" case is edited**: it still asserts no Short by, and now also asserts Over by is absent only when the payment is not OVERPAID. Its fixture (an UNDERPAID payment) keeps it a no-excess case |
| OQ-T101-3 | **No refund wording.** The spec defines no refund flow; the screen states the excess and nothing about what happens to it |
