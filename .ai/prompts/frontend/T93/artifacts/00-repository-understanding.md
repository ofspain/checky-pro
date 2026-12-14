<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T93 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T93 — createRole (R27) |
| **Statement** | *"createRole. Verifies `adminOperation_createRole_matchesRoleMatrix`. Cites R27."* (`tasks.md:165`) |
| **Builds on** | `AdminScreen.tsx` (ADMIN gets `AccountLookup`, COMPLIANCE `ComplianceAccountActions`); T89's `isSendableRoleName` |
| **Next** | T94 listRoles (`GET /admin/roles`), which will show what this creates |

## 1 · Contract

`POST /admin/roles`, **`[ADMIN]`**, body `CreateRoleRequest {name (required, maxLength 64), description (nullable,
maxLength 255)}`, `201 RoleResponse {name, description}` (`auth.yaml:496-514, 875-895`). Only the 201 is listed.
**There is no endpoint to delete or rename a role** (no `/admin/roles/{…}` path exists): a created role is permanent.

## 2 · Measured live (2026-12-14; probe roles `T93_51CA1A*` and others below, left in the LOCAL db)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| create | **201** `{name, description}` |
| the same name again | **409** `conflict` "Role name already exists" |
| the same name, other case | **201**: a DIFFERENT role (names are case-sensitive) |
| no description / `''` | 201, stored `null` / `''` |
| empty, blank, missing name; 65 chars; description 256 | **400** `validation-error` |
| 64 chars; description 255 | 201 |
| **`  NAME  `** (padded) | **201, stored with the padding** |
| **`NAME/S`, `NAME%P`, `.`** | **201** |
| a new role, assigned via T89's path | 204; it joins the effective list |

So the server **creates names that its own path endpoints cannot take** (T89 00: `/` → 400 HTML, `%` and `.` → 401,
which signs the ADMIN out). A role created with them can never be assigned or removed through the SPA (T89-T90 refuse
them locally), and with no delete endpoint it cannot be removed either. A padded name is unreachable too, because
T89 trims before sending.

Local db leftovers from this probe: `T93_51CA1A`, `t93_51ca1a`, `T93_51CA1A_B`, `_E`, `_D1`, the 64-char name,
`  T93_51CA1A_P  `, `T93_51CA1A/S`, `T93_51CA1A%P`, `T93_51CA1A SP`, `.`. The MERCHANT probe account holds
`T93_51CA1A`.

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where on the screen: the lookup is about ONE account; creating a role is about the catalogue |
| U2 | Whether to refuse locally the names the server accepts but nothing can then use |
| U3 | A confirmation step for an action nothing can undo |
