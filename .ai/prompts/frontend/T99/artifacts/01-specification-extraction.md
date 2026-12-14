<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T99 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the invoice's amount is shown as a decimal string |
| L7, `agents.md:70-72` | amounts are never a JS `Number`; every display scales by string or bigint shifting |
| T99 | the amount renders from the string as received |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **End to end on the screen:** the text shown under Amount is derived from the received string alone. Amounts no `Number` can hold survive digit for digit: 2^53 + 1 and its neighbours, 30 and 78 digits, `"0.1 + 0.2"`-style fractions (`"300000"` at 6 → `0.3`) |
| AC2 | **Nothing on the path makes a number of it.** Spies on `Number`, `parseFloat`, `parseInt` and `BigInt` see no amount during a render. A source scan of every production module that names `amount` (today: the screen and the scaler) finds no `Number(`, `parseFloat`, `parseInt`, `BigInt`, `Math.`, `toFixed`, `toLocaleString`, `Intl.NumberFormat`, unary `+` or arithmetic on an amount identifier |
| AC3 | **The scan's reach cannot shrink quietly:** it fails if a production module names an amount and is not on its list, so T100+ must add theirs |
| AC4 | **A number on the wire is never shown:** a JSON-number amount, however it would have rounded, fails the read and shows no digits of it |
| AC5 | `tasks.md` records T99 |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T99-1** | **T99 is test-only.** T98 built the path; T99 proves the whole path. If AC2's scan finds nothing to fix, no production file changes |
| **OQ-T99-2** | **"As received" means the received string is the only source**, scaled by string shifting as `agents.md` requires; it does not mean unscaled |
| OQ-T99-3 | **No locale grouping**: out of scope (English-only catalogue; no requirement). A later task can add it through `Intl.NumberFormat` with a string argument, never a number |
| OQ-T99-4 | **The spies** are installed around the render only, so the test framework's own use of `Number` does not count; they record calls whose argument is the received amount string or any of its digit runs |
