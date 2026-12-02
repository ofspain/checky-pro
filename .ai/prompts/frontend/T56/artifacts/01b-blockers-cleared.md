<!-- MODEL: Claude Opus 5 — Phase 1 addendum: the blockers are cleared. -->

# frontend · T56 · Phase 1 addendum — blockers cleared (2026-12-02)

T56 was parked at Phase 1 on 2026-12-01 behind three blockers. **All are now closed**, and closing the
last one found a live user-facing bug.

## 1 · `OQ-T56-1` — the contract gap: **CLOSED**

`contracts/api/auth.yaml` declared **no error response on any of its 26 paths** — zero `400`, zero
`problem+json` — so there was nothing typed to read R17's copy out of. Amended under the owner's approval
and pushed as `2143599d`:

- `POST /accounts`, `POST /accounts/password-reset`, `POST /accounts/me/password` each gain `400`;
- a `ProblemDetail` schema (RFC 9457, as Spring serialises it);
- `/accounts/me/password`'s two distinct 400s are **told apart by `type`, not status**.

**It documents the server rather than inventing it.** Verified: `openapi-typescript` regenerates clean,
frontend **2268/2268** with `tsc` clean, and `AuthOpenApiContractTest` **11/11**.

## 2 · `OQ-T55-6` — the length bound: **CLOSED** in the same edit

`ChangePasswordRequest` declared no bound while `PasswordAndTotpRequest.currentPassword` declared
`maxLength: 128` for the same value. Both now declare 128, noting the bound is documentation and the
server's policy ceiling is the enforcement.

## 3 · `OQ-T56-4` — may `RegisterScreen` gain a failure state: **CLOSED — and the premise was wrong**

The question was parked because R2's identical acknowledgement meant the screen was *deliberately* built
without a failure state, and a new one risked the enumeration protection T47 secured.

**The risk does not exist, and the source says so deliberately.** `AccountService.register` runs
`passwordPolicy.validate` **before** `existsByEmail`, with the reason written out at
`AccountService.java:71-78`:

> *"required for enumeration safety (L5). If the duplicate check ran first, a policy-violating password
> would return the uniform `202` for an already-registered email but a distinguishing `400` for a new one,
> letting a caller infer whether an email is registered from nothing but the content of the password they
> submit."*

And `DuplicateEmailException` is **caught in the controller and never surfaced**
(`AccountController.java:49-64`), so a duplicate always returns `202`. The only `400` reachable from
`POST /accounts` concerns **the password the caller just typed**, which they already know.

### What asking the question actually found

**Registration reports a server rejection as success.** Measured, not reasoned — a probe driving the real
route table with a 400 breach rejection:

```
PATH AFTER 400: /app/register/sent
TEXT: Check your emailCheck your email to finish creating your account.
```

`RegisterScreen.tsx:100` is `.then(() => navigate(...), () => setStatus('idle'))`. **`openapi-fetch`
resolves on a 400** — it rejects only on a parse failure, and `parseAs: 'stream'` prevents parsing. So the
success arm fires on a rejection, and the visitor is told to wait for an email that will never arrive for
an account that was never created.

T55's `ChangePasswordScreen` checks `response.ok`; `RegisterScreen` does not. **This is the same class of
defect T175 existed to stop being written a fourth time**, arriving from the opposite direction: T175
stopped a parse from swallowing a success, and here a missing status check swallows a failure.

**Owner decision (2026-12-02):** both screens **show the server's `detail` verbatim** on the form. R17
clause 1 is satisfied uniformly across the two screens in scope.

## 4 · Scope, settled

| Screen | In scope | Why |
|---|---|---|
| `ChangePasswordScreen` | **yes** | R17; `D-T55-2`'s generic `account.failureMessage` was an explicit stand-in for this |
| `RegisterScreen` | **yes** | R17, and it carries the measured bug above |
| `PasswordResetScreen` | **no** | `OQ-T56-3`: R15 wins, the specific requirement governs the general. **T54 is not reopened** |

**Status: UNPARKED. Proceeding to Phase 2.**
