<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T91 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T91 — assignRoleTemplate (R27) |
| **Statement** | *"assignRoleTemplate. Verifies `adminOperation_assignRoleTemplate_matchesRoleMatrix`. Cites R27."* (`tasks.md:163`) |
| **Builds on** | T89-T90: the role field, `openRoleStep`, `isSendableRoleName`, the re-read under a new generation, the shared guard |
| **Next** | T92 removeRoleTemplate, the same path with `DELETE` |

## 1 · Contract

`POST /admin/accounts/{accountUuid}/role-templates/{templateName}`, **`[ADMIN]`**, `204` "Role template assigned"
(`auth.yaml:464-479`); `templateName` a free string. Templates themselves (`/admin/role-templates`) are created by
`createRoleTemplate`, which `tasks.md` does not list as a frontend task; names are `maxLength: 64`.

## 2 · Measured live (2026-12-14; local probe templates `T91_COMP_D10660` = [COMPLIANCE] and `T91_ADMIN_A08EE4` = [ADMIN, COMPLIANCE], left in the LOCAL db with T90's)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| assign a template | **204**; its roles join the effective list |
| again | **204**: idempotent |
| lower-cased name, unknown name, `A%20B` | **404** "Role template not found: …": case-sensitive |
| **unknown account** | **500** (as FU-T89-1) |
| a template holding ADMIN to an account **without TOTP** | **409** "must have a confirmed TOTP enrollment before it can hold ADMIN", and **none** of its roles applied (atomic: COMPLIANCE not added either) |
| to a **DELETED** account | **204**, roles granted (as OQ-T89-3) |
| to a SUSPENDED account | 204 |
| `50%25` / `a%2Fb` | **401** / **400 HTML**, as T89 |

## 3 · Unknowns

| # | |
|---|---|
| U1 | One field for roles and templates (with more buttons), or a second, template field |
| U2 | Copy: the 204 is idempotent; the success line must hold whether or not it changed anything |
| U3 | The 409 names a role the template contains, not the template: copy has to say "a role in this template" |
