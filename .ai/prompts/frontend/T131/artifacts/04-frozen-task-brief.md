<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T131 · Phase 4 — Frozen Brief

**OQ-T131-1 is frozen as (a), tests only**: the user replied "kimi done" after being told that would freeze it. Open to
override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 tests only; 2.3 base units; 2.7 owner; 2.9 process | **accepted** |
| 2.2 every display at 0, 2, 6, 8, 18, 255 | **accepted, extended**: Over by as well as Short by. (`InvoicesScreen.tsx:224` is the detail's line; the list's is 140) |
| 2.4 the scaler's edges | **accepted, two examples corrected.** `1000000` at 6 is seven digits, one *more* than the decimals, not as many; `10000000` is two more. As many is `100000` → `0.1`. The round trip leaves out zero, which `toBaseUnits` refuses by contract (T104) |
| 2.5 a narrow inventory of display sites | **accepted, amended.** A list of known sites cannot fail when a *new* one is added, which is its stated purpose. The scan finds every rendered `.amount`, `.paid` and `.difference` in production, and compares that with the list |
| 2.6 the four mutants | **accepted**, with the list as a fifth |
| 2.8 one amount, `7041963852` | **amended.** That is under 2^53. The amount is `70419638529007199254`, which no `Number` holds |
| 255 decimals | **included** |

## 2 · Decisions

- **D1** One new suite, `baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`. No production or existing test change.
- **D2** AC1-AC5 of 01, as amended. Shown forms are written out.
