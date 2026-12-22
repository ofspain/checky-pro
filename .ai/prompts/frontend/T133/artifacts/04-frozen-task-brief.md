<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T133 · Phase 4 — Frozen Brief

**OQ-T133-1 is frozen as (a), refuse `5.0` at 0 decimals, tests only**: the user replied "kimi done" after being told that
would freeze it. Open to override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 refuse; 2.4 include `.5`; 2.6 owner and REACHED; 2.7 process | **accepted** |
| 2.2 one display case per screen | **accepted**, at `1200`, so a whole amount that loses its trailing zeros fails too |
| 2.3 direct and form cases | **accepted**, with `5.` and `.5` in both, and `2.5` at 1 as the form's accepted control |
| 2.5 the harness row | **accepted, example corrected.** `fraction.match(/[^0]/) === null` in place of `fraction.length > decimals` would refuse every fraction holding a nonzero digit, `2.5` at 6 included, and many cases would fail for that. 00 §3's row, which was measured, is kept: `fraction.length > decimals && /[^0]/.test(fraction)` |

## 2 · Decisions

- **D1** One new suite, `zeroDecimalTokenShowsWholeAmount.test.tsx`. No production or existing test change.
- **D2** AC1 one case per screen at 0 decimals; AC2 the typed side, direct and through the form; AC3 the record.
