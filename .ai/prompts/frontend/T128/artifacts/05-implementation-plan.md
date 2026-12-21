<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T128 · Phase 5 — Implementation Plan

1. `auth/roles.ts`: split out the decoder, add `currentSubject()`.
2. `InvoicesScreen.tsx`: the owner check.
3. Run the whole suite once to **measure** which fixtures break; give each a matching owner, and change no assertion.
4. Write the named suite; then the harness, audited on the named suite first with hard limits.
