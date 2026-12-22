<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T135 · Phase 2 — Task Implementation Brief

## Task
**T135 — Accessibility gate** (`tasks.md:248`; L11). A release gate.

## Scope
- **In:** `axe-core` as a dev dependency; `phase1ScreensPassAccessibilityChecks`.
- **Out:** fixing screens, unless the gate finds a violation. None is known (00 §3).

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`.

## Open questions for the owner

- **OQ-T135-1, where the checks run.**
  - **(a) Both** (proposed). A vitest suite, `phase1ScreensPassAccessibilityChecks.test.tsx`, runs axe over every screen
    and its states with fixtures. It is fast, runs in `pnpm test`, and can be checked with the mutation harness. Contrast is
    left to the browser. A Playwright case in `pnpm e2e` covers first states with contrast (00 §3).
  - (b) vitest only. Contrast would be checked statically from the design tokens.
  - (c) Playwright only. That means no data states until the chain is back, and Kimi cannot run it: its environment did not
    reach the stack at T134.
- **OQ-T135-2, keyboard.**
  - **(a) Cite** (proposed). The existing focus and live-region suites are cited; Tab order stays OQ-T174-5's gap.
  - (b) In the Playwright case, Tab through each first state and assert every control is reached.
- **Licence:** axe-core is MPL-2.0. It is a dev dependency and is not shipped in the bundle; noted for the owner.

## For Phase 3
Is (a)/(a) right? Which data states does AC2 need at minimum? How should the three incomplete rules in jsdom be treated?
