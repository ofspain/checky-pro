<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T96 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T96 — listRoleTemplates (R27) |
| **Statement** | *"listRoleTemplates. Verifies `adminOperation_listRoleTemplates_matchesRoleMatrix`. Cites R27."* (`tasks.md:168`) |
| **Builds on** | T94 (the role list: read on arrival, validated, sorted, padded names, re-read after a create that may have changed it), T95 (`TemplateCatalogue.tsx`) |
| **Next** | T97 listAuditEvents |

## 1 · Contract

`GET /admin/role-templates`, **`[ADMIN]`**, `200` an array of `RoleTemplateResponse {name, description (nullable),
roleNames: string[]}` (`auth.yaml:530-560, 913-925`). Only the 200 is listed.

## 2 · Measured live (2026-12-14; one more probe template `T96_504D6C` left in the LOCAL db)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| ADMIN | **200**, a bare array, **unpaginated** (`?page=0&size=1` ignored: all 12 came back) |
| order of templates | **creation order** (T90's probe first, the newest last) |
| fields | exactly `name`, `description`, `roleNames` |
| `description` | a string, `null`, or **`''`** (a template created with `description: ''` keeps it) |
| **order of `roleNames`** | **not stable**. The same template (`T95_D52548_ORD`) came back `[ADMIN, COMPLIANCE, USER]` from its 201, `[ADMIN, USER, COMPLIANCE]` in one list and `[ADMIN, COMPLIANCE, USER]` in the next: set order, per request |
| names | as T95 measured: padded (`  T95_D52548_P  `), `/`, a template named `USER`, two differing only in case |
| `roleNames` holding odd role names | yes (`t93_51ca1a`, `T93_51CA1A`, both kept) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where: T94 put the role list in `RoleCatalogue`; the template list belongs in `TemplateCatalogue`, after its form |
| U2 | How a template's roles are shown: T88's Roles row joins with ", " |
| U3 | The arrival now makes a SECOND catalogue read: the older admin suites that route `GET /admin/roles` apart, and T95's suite (which serves every request and throws on an unexpected one), meet it |
