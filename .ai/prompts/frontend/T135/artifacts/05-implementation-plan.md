<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T135 · Phase 5 — Implementation Plan

1. **D1:** `axe-core` 4.14.1, pinned, as a frontend dev dependency.
2. Measure which requests each screen makes, and why jsdom leaves the two page rules undecided (04 §1, 2.6).
3. **D2:** one table of screen states, with answers taken from the suites that already serve them, and a REACHED check
   for each. Then the controls, the measured cases, a coverage case over the route lists, and the record.
4. **D3:** the browser case in `pnpm e2e`; the runner makes an ADMIN too.
5. The harness, the named-suite audit, and hand checks for the browser half.
