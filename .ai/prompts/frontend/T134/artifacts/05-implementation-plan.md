<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T134 · Phase 5 — Implementation Plan

1. **D1, auth:** `LoginPageFilter` and its config; three integration cases in `SasLoginIntegrationTest`, a unit test; the
   whole auth suite; the integration cases checked against the filter left unregistered.
2. `dev-account --no-mfa`, and `lastTotpWindow`, so the run can make a plain account and a fresh code.
3. **D2:** `@playwright/test` 1.66.1, its `v1.66.1-noble` image, `playwright.config.ts`, `e2e/run.sh`, `pnpm e2e`.
4. **D3:** the cases; then the hand checks of 04 §1, 2.10.
