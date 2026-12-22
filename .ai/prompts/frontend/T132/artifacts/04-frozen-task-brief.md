<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T132 · Phase 4 — Frozen Brief

**OQ-T132-1 is frozen as (a), tests only**: the user replied "kimi done" after being told that would freeze it. Open to
override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 tests only; 2.4 keep the callers, two lists; 2.7 Vite's `parseSync`; 2.8 process | **accepted** |
| 2.2 the operations to list | **accepted, amended.** Binary `+` is left out: on this path it joins strings, and adding to an amount needs a number first, which a listed operation would make. **Added:** `< > <= >=` and loose `== !=`, which convert too. The five files hold **16 comparisons** (all on lengths, decimals, confirmations or a `BigInt`) and no loose equality, so the list is **25**, not 9. The sentinel runs the scan over code text; it plants nothing in a file |
| 2.3 watch the detail, receipt and create form | **accepted, amounts corrected.** Kimi proposes long amounts and uint256-max. All five of 00 §4's conversions fire only under **16 digits**, so long amounts alone would leave them asleep. Each screen is watched at a 12-digit amount and at a 20-digit one, and a call is recorded on a run of **six** of the amount's digits, not three |
| 2.5 a helper outside the five | **accepted in the simple form.** The scanned files must be `amount.ts` and every production file importing it. Still missed: a helper reached another way; T99's module list is the net there |
| 2.6 the five mutants | **accepted.** Rows 1-3 fall to both AC1 (`Number`) and AC2; rows 4-5 to AC1 only |

## 2 · Decisions

- **D1** One new suite, `amountScalingUsesNoNumberType.test.tsx`. No production or existing test change.
- **D2** AC1 the listed operations (25, in two lists); AC2 the watch on three screens; AC3 the record.
