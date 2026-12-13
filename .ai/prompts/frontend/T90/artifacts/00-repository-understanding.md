<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T90 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T90 — removeRole (R27) |
| **Statement** | *"removeRole. Verifies `adminOperation_removeRole_matchesRoleMatrix`. Cites R27."* (`tasks.md:162`) |
| **Builds on** | T88's Roles row; T89's role-name field, Assign, `isSendableRoleName`, the re-read under a new generation |

## 1 · Contract

`DELETE /admin/accounts/{accountUuid}/roles/{roleName}`, **`[ADMIN]`**, `204` "Remove a **directly-assigned** role"
(`auth.yaml:452-462`). Nothing else documented.

## 2 · Measured live (2026-12-13, fresh accounts)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| remove a held direct role | **204**; gone from the effective list |
| remove a role not held | **204**: idempotent |
| `merchant` (lower case), `NO_SUCH_ROLE` | **404** `not-found` |
| remove the account's **last** role | 204; roles `[]` |
| **unknown account UUID** | **204** (assign answered 500; FU-T89-1) |
| `50%25` / `a%2Fb` | **401** / **400 HTML**, as T89 |
| **ADMIN removes ADMIN from itself** | **204**; its roles `[]`; its current token still works until it expires |
| a role held **only through a template** (local probe template `T90_PROBE_33FB38`, left in the local DB) | **204**, and the role **stays** in the effective list |
| the same role held directly **and** through a template | 204; it stays (the template still grants it) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where: the T89 field with a second button, or a Remove per name in the Roles row |
| U2 | Success copy, when a 204 may change nothing (idempotent; template-held) |
| U3 | An ADMIN removing ADMIN from itself: allowed by the server; it can leave the platform with no administrator |
| U4 | States offered on |
