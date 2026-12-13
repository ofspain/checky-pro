<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T89 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T89 — assignRole (R27) |
| **Statement** | *"assignRole. Verifies `adminOperation_assignRole_matchesRoleMatrix`. Cites R27."* (`tasks.md:161`) |
| **Builds on** | T88's Roles row on the ADMIN lookup (`loadRoles`, `rolesGeneration`) |

## 1 · Contract

`POST /admin/accounts/{accountUuid}/roles/{roleName}`, **`bearerAuth: [ADMIN]`**, `204` "Role assigned"; nothing
else documented (`auth.yaml:440-451`). `roleName` is a free string path parameter.

## 2 · Measured live (2026-12-13, fresh accounts)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| ADMIN assigns COMPLIANCE to a MERCHANT | **204**, no body; roles then `["COMPLIANCE","MERCHANT"]` |
| the same again; MERCHANT to one who holds it | **204**: **idempotent**, nothing tells "assigned" from "already held" |
| `compliance` (lower case), `NO_SUCH_ROLE`, `A B` | **404** `not-found`, detail names the role: names are **case-sensitive** |
| **unknown account UUID** | **500** (not 404): a backend defect (FU-T89-1) |
| `not-a-uuid` | 500 (as OQ-T82-3) |
| **MERCHANT or ADMIN** to an account without confirmed TOTP (pending, or a deleted one) | **409** `invalid-state` "must have a confirmed TOTP enrollment before it can hold MERCHANT/ADMIN" |
| USER / COMPLIANCE to a pending account | 204 |
| any role to a **SUSPENDED** account | 204 |
| USER / COMPLIANCE to a **DELETED** account | **204**: the server lets a deleted account gain roles (OQ-T89-3) |
| ADMIN to **itself** | 204 |
| `GET /admin/roles` (T94's) | `[{name, description}]`: USER, MERCHANT, ADMIN, COMPLIANCE |
| the assignee's **existing** token | unchanged (roles are in the token; it learns the new role at its next sign-in or refresh) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | How the role name is chosen: typed, or picked from `listRoles` (T94, not built) |
| U2 | Path encoding of a typed name (a `/` or `%` in the name): does the generated client encode path parameters? Measure at implementation |
| U3 | The success line: the 204 cannot say whether anything changed |
| U4 | Which account states offer it (server allows all, DELETED included) |
| U5 | After the 204: the Roles row is stale; re-read it with T88's `loadRoles` |
