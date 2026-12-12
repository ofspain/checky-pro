<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T80 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | `revokeOutcome`, `revoking` (state mirror of `inFlight`), `outcomeRef` | D1, D4 |
| 2 | Effect: focus the holder when a new outcome is set | D3 |
| 3 | `confirmRevoke(key)`: T79's gate, then branch on status; 401 → nothing; 204 / 404 / other / rejection → outcome **and** `loadKeys()` | D1, D2 |
| 4 | Outcome line in the existing `StatusRegion`, inside a `FocusHolder` | D3 |
| 5 | Revoke: `aria-busy`, press ignored while busy, otherwise clears the outcome and opens the step | D4, D5 |
| 6 | Three catalogue keys; primitives census key set | D6 |
| 7 | T79's two drivers adjusted (§4 of the freeze) | — |
| 8 | The named suite | all |
