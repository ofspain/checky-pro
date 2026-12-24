<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T136 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T136): login refusals are indistinguishable across six account states, in copy, headers and timing (L4)
```

## Commit message

```
Release gate in pnpm e2e. A live account with a wrong password, an unknown
email, and pending, suspended, locked and deleted accounts are each refused
with the same redirect, headers and page, and in the same time. The timing
was not: auth refused all but a live account before hashing, 6-9 ms against
~500 ms, which told a prober which emails were live. Fixed in auth (one hash
on every refusal, owner 2026-12-24); the gate fails against the revert.
```

## Files

- **auth (76c4a913):** `TotpAuthenticationProvider.java`, `TotpAuthenticationProviderTest.java`.
- **frontend:** `e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts` (5), `e2e/run.sh` (eight state accounts).

## Verification

| | |
|---|---|
| `pnpm e2e` | **15/15** |
| Against auth with the fix reverted | AC3 fails: 532 against 9 ms |
| Auth suite | **803/803** |
| Frontend unit suite | **4085/4085**, unchanged |
