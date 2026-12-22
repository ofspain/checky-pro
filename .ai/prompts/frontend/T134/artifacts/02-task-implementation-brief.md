<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T134 · Phase 2 — Task Implementation Brief

## Task
**T134 — OIDC round trip** (`tasks.md:246`; L1). The first release gate.

## Purpose
Prove in a real browser, against the real auth service, that a person can sign in, and that L1 and L3 hold on the way.

## Scope
- **In:** `frontend/e2e/oidcRoundTripEndToEnd.spec.ts`, a Playwright config, `@playwright/test`, a `pnpm e2e` script
  (OQ-T134-2 a). Under OQ-T134-1 (a), also the auth login page: a **backend** change, owned outside this spec.
- **Out:** the SPA's auth code, which has no known defect here.

## Files NOT to Modify
`spec/**`, `contracts/**`, `infra/deploy/secrets/**`; `services/**` unless OQ-T134-1 (a) is chosen.

## Constraints
- **A gate, not a unit suite**: it needs the stack, so it stays out of `pnpm test` and the vitest harness. Its "mutants" are
  checked by hand, by breaking the stack's behaviour, not the SPA's.
- Accounts are made per run (`bin/dev-account`); no password or token is committed.
- The Playwright image tag must equal the `@playwright/test` version.

## For Phase 3
- Is a hand-driven check against the stack enough evidence for a gate, given the harness cannot run it?
- AC3: which cookies can the SPA set at all? The auth service's session cookie is not the SPA's.

## Open Questions
OQ-T134-1 and OQ-T134-2 (owner); (a) is proposed for both.
