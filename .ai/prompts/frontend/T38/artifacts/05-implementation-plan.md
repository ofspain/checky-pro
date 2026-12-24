<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T38 · Phase 5 — Implementation Plan

1. Move T134's sign-in helpers to `e2e/support/signIn.ts` verbatim (D1); T134 only imports them.
2. `run.sh` makes T38 its own account. Login is rate limited per email, 10 a minute (T136 07 §2), and `plain` already serves
   T134.
3. The gate, D2-D3.
4. Hand checks, D4, in the main checkout and restored.
