<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T132 · Phase 0 — Repository Understanding

Started while T131's harness runs. T132 does not depend on its result. Read from source, and measured with mutants.

## 1 · The task

`tasks.md:242`: "The scaling path uses string or bigint arithmetic only. Verifies `amountScalingUsesNoNumberType`. Cites
R37, L7." Q2 is resolved.

## 2 · The scaling path

| Step | Code |
|---|---|
| Base units to a decimal | `amount.ts` `scaleBaseUnits`: string shifting |
| The difference | `amount.ts` `baseUnitDifference`: `BigInt` |
| Typed decimal to base units | `amount.ts` `toBaseUnits`: string shifting |
| Callers | `InvoicesScreen`, `InvoiceDetailScreen`, `ReceiptScreen`, `InvoiceCreateForm` |

`decimals` and string lengths are numbers, rightly: they are counts, not amounts.

## 3 · What guards it today

- **T98 AC4** scans `amount.ts` for `Number`, `parseInt`, `parseFloat`, `Math` and formatters, lists its plain arithmetic, and
  refuses a sign or `- * / %` beside five names: `amount`, `digits`, `padded`, `whole`, `fraction`.
- **T99 AC2, T130 AC2** watch those functions while the **list** renders. No other screen is watched.
- **T99 AC3** scans the modules, but only for identifiers containing `amount`.

## 4 · Measured: five conversions nothing notices

Each converts only values under 16 digits, so nothing shown changes. The invoice suites were run (631 cases):

| Conversion | Result |
|---|---|
| Detail, payment amount, through a local called `raw` | **not caught** |
| Receipt, amount, through a local called `raw` | **not caught** |
| Create form, the typed amount, through a parameter called `typed` | **not caught** |
| `toBaseUnits`: unary `+` on `digits`, renamed `n` and cast | **not caught** |
| `baseUnitDifference`: `* 1` on the result, called `d` and cast | **not caught** |
| `scaleBaseUnits`: `Number(whole)` | caught (3 cases) |
| `baseUnitDifference` and `toBaseUnits`: `Number(...)`, run together with the first two rows | caught, by T98's scan |

The first three were planted together, and so were the next two; each group passed 631/631.

All five get past a check that goes by a name, or that watches another screen.

Production is right today. These five show no wrong amount at this size. They matter because the rule forbids the method:
the same line without its length guard loses digits past 2^53.

## 5 · A check that ignores names is possible, but not with the compiler

- **TypeScript is 7.0.2.** Its package exports only the version; the classic `createProgram` API is gone, and what replaces
  it is exported as `unstable`.
- **Vite's `parseSync`** is installed and parses TypeScript and TSX. A prototype listed every `- * / %` and bitwise operation,
  sign, `++`, compound assignment, and use of `Number`, `parseInt`, `parseFloat`, `Math` or `Intl` in the five files, in about
  10 ms. It found both renamed conversions of §4 when given them.
- Today the five files hold **nine** in all: in `amount.ts`, two of `padded.length - decimals` and one `BigInt - BigInt`; in the
  four callers, one `cycle += 1` and five `Number`s. Four are `Number.isInteger` on
  decimals or confirmations, and one reads the typed decimals (`InvoiceCreateForm.tsx:43`). None touches an amount.
