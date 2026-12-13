<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T83 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T83 — adminDeleteAccount (R27) |
| **Statement** | *"adminDeleteAccount. Verifies `adminOperation_adminDeleteAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:155`) |
| **R27** | ADMIN is offered `adminDeleteAccount`; COMPLIANCE is **not** (its four are suspend, reinstate, unlock, audit) (`requirements.md:89-97`) |

## 1 · What exists

| Thing | Fact |
|---|---|
| Admin area | T81: `AdminRoute` → `AdminScreen` for ADMIN and COMPLIANCE. T82: `AccountLookup` inside it, rendered only when `hasRole(currentRoles(), 'ADMIN')` |
| The account in hand | T82's lookup holds the looked-up `AccountResponse` in screen state, with a generation counter and a `StatusRegion` |
| Contract | `DELETE /admin/accounts/{accountUuid}`, `bearerAuth: [ADMIN]`, **only `200` declared** → `AccountResponse` "the account's new state" (`auth.yaml:283-296`). Same path as `adminGetAccount` |
| Backend | `AccountService.delete` → `Account.markDeleted()`: **terminal**, clears the password hash, row kept for audit; publishes `user.deleted`, audits `account.deleted`. Throws `InvalidAccountStateException` if already `DELETED` (`Account.java:107-114`, `AccountService.java:293-299`) |
| Destructive-action precedent | R26 (API-key revoke) "SHALL require confirmation"; T79 built it: one confirmation at a time, focus to **Cancel** on open (`ApiKeysScreen.tsx:104-160`). R27 says nothing about confirmation |
| L4 pin | T56 AC6 (`accountStatesProduce…test.tsx:512-542`): exactly one production module has `/admin/` literals, and its literals equal **exactly** `['/admin/accounts/{accountUuid}']`. A second call with the same literal makes the array length 2: **the pin fails at this task as written** |
| Client census | `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:261`: T82's `GET` row. `DELETE` needs its own row |

## 2 · Measured live (2026-12-13, five fresh accounts, through the edge)

| Caller → request | Result |
|---|---|
| no token | 401 |
| **COMPLIANCE** → a MERCHANT | **403** `problem+json` `forbidden` |
| MERCHANT → another MERCHANT | 403 |
| ADMIN → well-formed unknown UUID | **404** `not-found`, "Account not found" — **not in the contract** |
| ADMIN → `not-a-uuid` | **500** `internal-error` (as OQ-T82-3) |
| ADMIN → an ACTIVE MERCHANT | **200** `application/json`, `status: "DELETED"`, other four fields unchanged |
| ADMIN → the same account **again** | **409** `problem+json` `invalid-state`, detail names the UUID and status — **not in the contract** |
| ADMIN → `GET` it afterwards | 200, `DELETED` |
| **The deleted MERCHANT's own unexpired token** | `GET /accounts/me` **200** (status `DELETED`); `GET /api-keys` **200** |
| **ADMIN deletes ITSELF** | **200**, `DELETED`. Nothing refuses it |
| **That deleted ADMIN's unexpired token** | `DELETE` another account: **200**. A deleted admin keeps admin power until the token expires (≤ 15 min) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where delete lives: on T82's result (the operator has just looked the account up), ADMIN only by construction |
| U2 | **Confirmation.** Not required by R27; the action is terminal. T79's pattern exists |
| U3 | Outcomes: 200 (show the new state), 404, 403, **409 already deleted**, other/transport, 401 (boundary) |
| U4 | Offer Delete for an account already `DELETED`? The server answers 409 |
| U5 | **Self-deletion** is accepted by the server; the SPA can know its own `sub` only by decoding the token (T19's decoder allowlist) |
| U6 | T56's L4 pin and the client census must admit a second operation on the same path |
