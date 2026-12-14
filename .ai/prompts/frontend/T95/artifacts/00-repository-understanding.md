<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T95 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T95 — createRoleTemplate (R27) |
| **Statement** | *"createRoleTemplate. Verifies `adminOperation_createRoleTemplate_matchesRoleMatrix`. Cites R27."* (`tasks.md:167`) |
| **Builds on** | T93's create pattern (`RoleCatalogue.tsx`: own guard, confirmation, refusals), T94's role list, T91's template field, `Checkbox` (T74) |
| **Next** | T96 listRoleTemplates |

## 1 · Contract

`POST /admin/role-templates`, **`[ADMIN]`**, body `CreateRoleTemplateRequest {name (required, maxLength 64), description
(nullable, maxLength 255), roleNames (required, string[])}`, `201 RoleTemplateResponse {name, description, roleNames}`
(`auth.yaml:530-548, 897-925`). Only the 201 is listed. **No path removes or edits a template** (the only
`role-templates` paths are this one and T91/T92's per-account one): a created template is permanent.

## 2 · Measured live (2026-12-14; probe templates `T95_D52548*`, `t95_d52548`, `USER`, left in the LOCAL db)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| create | **201** `{name, description, roleNames}` |
| the same name again | **409** `conflict` "Role template name already exists" |
| the same name, other case | 201: a different template |
| `roleNames` empty, missing, `null`, or holding `''` | **400** `validation-error` |
| a role that does not exist, alone or beside a known one | **404** "Role not found: NO_SUCH_ROLE"; **nothing created** (the `_MIX` name was free afterwards: not in the list) |
| a role in the wrong case; a padded role name | **404**: role names are exact |
| a role listed twice | 201, stored once |
| `[USER, ADMIN, COMPLIANCE]` | 201, returned `[ADMIN, COMPLIANCE, USER]`. **CORRECTED in Phase 4: not sorted.** `[t93_51ca1a, USER, T93_51CA1A, ADMIN]` came back `[t93_51ca1a, ADMIN, USER, T93_51CA1A]`: set order, which three upper-case names made look sorted |
| a template named `USER` (a role's name) | **201**: templates are a separate namespace (T91 D1 confirmed) |
| a template holding ADMIN | 201 (TOTP is checked when it is ASSIGNED, T91's 409) |
| empty, blank, 65 chars; description 256 | 400 |
| `NAME/S`; `  NAME_P  ` | **201** (as roles: FU-T93-1, now for templates too) |

T91 sends a template name in the PATH, so the names T93 refuses for roles are equally unusable for templates.

## 3 · Unknowns

| # | |
|---|---|
| U1 | How ADMIN chooses the roles: free text invites T95's measured 404s (case, padding, typos); the roles already listed (T94) can be offered as choices |
| U2 | Where: beside the role list it chooses from |
| U3 | A 404 now means "a role you chose no longer exists": only if the list is stale |
