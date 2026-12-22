<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T133 · Phase 1 — Specification Extraction

## Business Rules
- **R37**: scale by the token's decimals, by string or bigint shifting.

## Locked Decisions
- L7. T104 D2: a typed value with more fraction digits than the token has "is refused, not truncated".

## Acceptance Criteria (proposed)
1. **A zero-decimal amount is shown whole** on each screen: no point, no fraction. The cases are 00 §2's; T133 cites them
   and adds one per screen only where none asserts the absence of a point.
2. **A typed amount for a zero-decimal token is whole**: `5` is sent as `5`; `5.`, `5.0`, `5.00` and `.5` are refused, and
   nothing is sent. And past any token's decimals: `2.50` at 1 is refused.
3. The record.

## Open Questions
- **OQ-T133-1 (owner): refuse `5.0` at 0 decimals?** (a) Refuse it, as today and as T104 D2 froze. (b) Accept it as `5`:
  the zeros say nothing. That changes production and T104's frozen rule. **(a) is proposed.**
