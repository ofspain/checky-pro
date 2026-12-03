<!-- MODEL: Claude Opus 5 — Phase 12 (Test Review Response). -->

# frontend · T58 · Phase 12 — Test Review Response

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Result** | 9 findings, **none requiring a change** · independently re-verified |

## Independent verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| `vitest run` (harness baseline) | **0 failed of 2314** |
| `10-mutation-harness.py` | **18/18 killed**, canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

Log: `artifacts/12-mutation-run.txt`.

**The canary's reach was re-derived, not carried over.** R5 and the verdict both quote *"the canary now
kills 8 cases"* — my own Phase 10 figure handed back. Re-parsed from this run's attribution: **8**,
confirmed. A number repeated between artifacts is still a number to measure; the last one I let travel
unchecked was T57's *"16 of 17"*, which came from the kill list instead of the denominator and was wrong.

## The nine findings

All Positive or Observation. R1, R3–R8 confirm Phase 9's correction from the other side, and two are worth
naming for what they identify rather than praise:

**R4** — *"The gap was not a missing row; it was a weak assertion in an existing row."* That is the precise
diagnosis. Coverage was 23/23 before Phase 9 and 23/23 after, and the harness was never expanded. A
coverage number counts whether each case *has* a killer, not whether each case *claims* anything.

**R2** is the Observation and it is a correction to my process, not to the code:

> *"The same lesson had to be learned twice in one task."*

Phase 7 fixed AC5's `text.length > 20` vacuity; Phase 9 fixed the identical vacuity in AC1. Both are now
outcome-marker assertions. **Saved as a standing rule**, because the shape recurs and reads innocuous:
*"the render is non-trivial"* is a weaker claim than *"the render reached the outcome"*, and they look the
same in a diff.

**Phase 12 complete.** No production or test code changed.
