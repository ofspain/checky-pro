<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T101 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T101): an overpaid invoice shows what was paid and exactly the excess (R31)
```

## Commit message

```
T100's shortfall check becomes one discrepancyOf for both directions.
The invoice must be UNDERPAID or OVERPAID, exactly one payment's mark
must equal that state, its amount be known and in the invoice's
decimals, and the difference positive. The screen then shows Paid and
either Short by or Over by, never both, subtracted with BigInt and
scaled by the invoice's decimals. T100's suite passes unchanged.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **27 / 27**; T100 **89 / 89**; whole **3476 / 3476**; `tsc` / `oxlint` 0 / 0; harness **16 / 16 killable
killed**, two equivalent survivors (both predicted), canary live, 0 disagreements; per-case 26 / 27.

## Next

T102 (`tasks.md:197`): an EXPIRED invoice shows as expired, not as open.
