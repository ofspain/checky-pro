<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T38 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T38): after sign-out, sign-in stops at the password step, measured live (R19)
```

## Commit message

```
Browser gate in pnpm e2e. A person signs in, presses Sign out, and starts
sign-in again: the hosted page asks for the password, and the server issues
no code to that browser although a session cookie remains. A control shows
that without sign-out the same browser resumes silently. T134's sign-in
steps move to e2e/support/signIn.ts. Test-only; T36 built the behaviour.
```

## Files

- `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts` (5 cases)
- `frontend/e2e/support/signIn.ts` (moved from T134)
- `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts` (imports only)
- `frontend/e2e/run.sh` (one account)

## Verification

| | |
|---|---|
| `pnpm e2e` | **20/20** |
| Hand checks | a sign-out skipping `/connect/logout` fails AC1 and AC4; without `id_token_hint` SAS does not sign out |
