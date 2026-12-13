<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T84 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T84 — adminActivateAccount (R27) |
| **Statement** | *"adminActivateAccount. Verifies `adminOperation_adminActivateAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:156`) |
| **R27** | ADMIN is offered `adminActivateAccount`; COMPLIANCE is **not** (`requirements.md:89-97`) |

## 1 · What exists

| Thing | Fact |
|---|---|
| Admin area | T81 shell; T82 lookup (ADMIN only, `AdminScreen` gate); **T83 delete** on the shown account: T79 confirmation, generation counter shared with the lookup, in-flight ref, outcome in a `FocusHolder` inside the `StatusRegion`, result cleared on any non-200 |
| Contract | `POST /admin/accounts/{accountUuid}/activate`, `bearerAuth: [ADMIN]`, no body, **only `200`** → `AccountResponse` "The account's new state" (`auth.yaml:298-312`). Summary: *"admin stopgap for email verification"* |
| Backend | `Account.activateEmail()`: `requireStatus(PENDING_VERIFICATION)`, then `emailVerified = true`, `status = ACTIVE` (`Account.java:75-79`). Audited `account.activated` (D-024) |
| Why it exists | D-024 (`auth-decisions.md:204`): self-service verification was not built, so activation was exposed as an ADMIN action instead. **Self-service `POST /accounts/verify-email` now exists** (the dev-account script uses it), so this is now an override, not the only path |
| Pins this task meets | T56 L4 pin (`accountStates…test.tsx`): the `/admin/` literals of `AccountLookup.tsx` as a set equal `{'/admin/accounts/{accountUuid}'}`, methods exactly `DELETE`, `GET`: **fails at this task as written** (a second path). Client census: a `POST` row. T28: any new state words in copy, and the gate on `PENDING_VERIFICATION` |

## 2 · Measured live (2026-12-13, fresh accounts; pending accounts registered and left unverified, UUIDs read from `auth.accounts`)

| Caller → request | Result |
|---|---|
| no token | 401 |
| **COMPLIANCE** → a pending account | **403** `forbidden` |
| MERCHANT → same | 403 |
| ADMIN → unknown UUID | 404 `not-found` (undocumented) |
| ADMIN → `not-a-uuid` | 500 (as OQ-T82-3) |
| ADMIN → **PENDING_VERIFICATION** | **200**, `status: ACTIVE`, **`emailVerified: true`** |
| ADMIN → same again (now ACTIVE) | **409** `invalid-state`, "cannot activate email while ACTIVE" |
| ADMIN → an ACTIVE account | 409 |
| ADMIN → SUSPENDED (from pending) | 409 "…while SUSPENDED" |
| ADMIN → DELETED | 409 "…while DELETED" |
| ADMIN → with a JSON body | ignored; outcome by state |

Incidental, not this task's: `GET /admin/accounts/` (empty UUID) is **500**, and `POST /admin/accounts//activate` with a valid ADMIN token is **401**. The SPA never builds either (it always has a validated UUID).

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where Activate lives: beside Delete on the shown account, offered **only** when `status === 'PENDING_VERIFICATION'` (every other state 409s) |
| U2 | **Confirmation?** Activation is not destructive, but it marks an email **verified without proof**, and nothing in the SPA can unset that (suspend/reinstate keeps `emailVerified`) |
| U3 | **Second action on one account.** T83's machinery (step, generation, in-flight, outcome) was written for one action. Duplicate it, or generalise it now that a second exists, with three more lifecycle actions to come (T85-T87) |
| U4 | Outcomes: 200 (new state), 404, 403, 409 (**no longer pending**: not one state, any of four), other/transport, 401 (boundary) |
| U5 | T56 pin and the census must admit a second admin path |
| U6 | **Ahead, not this task:** T85-T87 (suspend, reinstate, unlock) are COMPLIANCE operations too, but T82's lookup is ADMIN-only (D-033). COMPLIANCE will need a way to act on an account it cannot look up |
