<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T133 · Phase 0 — Repository Understanding

Read from source, and measured with mutants. Docker is down.

## 1 · The task

`tasks.md:243`: "A token with zero decimals shows a whole amount. Verifies `zeroDecimalTokenShowsWholeAmount`. Cites R37."

## 2 · What already shows a zero-decimal amount

| Display | Cases at 0 decimals |
|---|---|
| The list | T98 AC4 (`42`, `0`, `100`, `9007199254740993`), T99, T130 AC1, T131 |
| The detail's Amount, Paid, difference | T100, T101 (`10`, `3`, `7`, past 2^53), T131 |
| The receipt's Amount and decimals | T131 |
| The create form, typed `42` and `007` | T104 |

## 3 · Measured: eight zero-decimal mistakes, all invoice suites (648 cases)

| Mistake | Result |
|---|---|
| A whole amount gets `.0` | caught (27) |
| A whole amount gets a trailing point | caught (27) |
| The receipt shows no decimals when they are 0 | caught (1) |
| The list, detail or receipt refuses 0 decimals | caught (14, 11, 4) |
| The create form refuses 0 decimals | caught (2) |
| **A typed fraction of zeros past the token's decimals is accepted** | **not caught: 648/648 pass** |

The last was first planted with `/[1-9]/`; one case failed, and only because T98's arithmetic scan matches the `-` inside
it. Planted as `/[^0]/`, nothing fails.

**What it would do:** `toBaseUnits('5.0', 0)` is `'50'`. A merchant typing `5.0` for a zero-decimal token would create an
invoice for **50**; `2.50` at 1 decimal would be `250`, ten times `2.5`. Production refuses both today (`amount.ts:43`).
