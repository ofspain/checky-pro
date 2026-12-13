<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T88 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T88 — getEffectiveRoles (R27) |
| **Statement** | *"getEffectiveRoles. Verifies `adminOperation_getEffectiveRoles_matchesRoleMatrix`. Cites R27."* (`tasks.md:160`) |
| **Next** | T89-T94 are the role operations (`assignRole`, `removeRole`, `assignRoleTemplate`, `removeRoleTemplate`, `createRole`, `listRoles`): **all ADMIN-only**. T88 is the read they build on |

## 1 · What exists

| Thing | Fact |
|---|---|
| ADMIN lookup | `AccountLookup.tsx`: `GET /admin/accounts/{uuid}` → a `FieldList` (ID, email, verified, status) and five actions |
| Contract | `GET /admin/accounts/{accountUuid}/roles`, **`bearerAuth: [ADMIN]` only**, 200 → **`string[]`** "effective role names (direct + template-derived)" (`auth.yaml:422-438`). No other response documented |
| COMPLIANCE | the ID-only form; R27 gives COMPLIANCE no role operation |

## 2 · Measured live (2026-12-13, fresh accounts)

| Caller → request | Result |
|---|---|
| no token | 401 |
| MERCHANT | 403 |
| **COMPLIANCE** | **403** |
| ADMIN → MERCHANT / COMPLIANCE / ADMIN account | 200 `["MERCHANT"]` / `["COMPLIANCE"]` / `["ADMIN"]` |
| ADMIN → PENDING_VERIFICATION (self-registered) | 200 **`[]`** |
| **ADMIN → unknown UUID** | **200 `[]`**: not 404. "No roles" and "no such account" are indistinguishable |
| ADMIN → `not-a-uuid` | 500 (as OQ-T82-3) |
| ADMIN → SUSPENDED | 200, roles kept |
| Activate (pending → active) | roles **unchanged** (`[]` before and after) |
| **Delete** | roles **kept** (`["MERCHANT"]` after delete) |

No account action built so far (T83-T87) changes an account's roles.

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where: a Roles row in the lookup's `FieldList`, fetched **after** the lookup's 200 (the account is confirmed; an empty list then means "no roles", not "no account") |
| U2 | Rendering an open set: `createRole` (T93) makes custom roles, so names cannot be catalogue words. Raw names, as the server sends them |
| U3 | States: loading, none (`[]`), failure. A roles failure must not hide the account the lookup did find |
| U4 | Superseding: a new lookup while roles are in flight; generation as T82 |
| U5 | Census: `GET` literal reading its 200 (a second GET in `AccountLookup`); T56 paths + `/roles`, methods + `GET` |
