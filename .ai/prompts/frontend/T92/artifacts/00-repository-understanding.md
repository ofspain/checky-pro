<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T92 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T92 — removeRoleTemplate (R27) |
| **Statement** | *"removeRoleTemplate. Verifies `adminOperation_removeRoleTemplate_matchesRoleMatrix`. Cites R27."* (`tasks.md:164`) |
| **Builds on** | T91's template field, `RoleAction`/`isRoleAction()`, `openRoleStep`; T90's Remove beside Assign |

## 1 · Contract

`DELETE /admin/accounts/{accountUuid}/role-templates/{templateName}`, **`[ADMIN]`**, `204` "Role template removed"
(`auth.yaml:480-494`), only.

## 2 · A correction to T91 Phase 0

T91 00 §1 said `createRoleTemplate` "is not listed as a frontend task". **Wrong**: `tasks.md:167-168` lists
**T95 createRoleTemplate** and **T96 listRoleTemplates**, after T93 createRole and T94 listRoles. Nothing T91 built
depended on it.

## 3 · Measured live (2026-12-14, probe template `T91_COMP_D10660` = [COMPLIANCE])

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| remove a template the account never held | **204** |
| remove an assigned template | **204**; its roles leave the effective list |
| again | **204**: idempotent |
| unknown template; lower-cased name | **404** "Role template not found": case-sensitive |
| **unknown account** | **204** (as removeRole; the assign path's 500 does not recur) |
| a role held **directly and** through the template | **survives** the 204 (`['COMPLIANCE', 'MERCHANT']` after) |
| a DELETED account | 204 |
| `50%25` / `a%2Fb` | **401** / **400 HTML**, as T89-T91 |

No 409 was produced, and none is expected: removal never adds a role needing TOTP.

## 4 · Unknowns

| # | |
|---|---|
| U1 | Copy: what a 204 promises when a role also held directly, or through another template, survives it |
| U2 | Self-ADMIN: an ADMIN removing a template that grants its own ADMIN; as T90, the SPA cannot know (R20) |
