<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T94 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T94 — listRoles (R27) |
| **Statement** | *"listRoles. Verifies `adminOperation_listRoles_matchesRoleMatrix`. Cites R27."* (`tasks.md:166`) |
| **Builds on** | T93's `RoleCatalogue.tsx` (create), T77's `EntryList` of `FieldList`s (the API keys), T88's Roles row |

## 1 · Contract

`GET /admin/roles`, **`[ADMIN]`**, `200` array of `RoleResponse {name (required), description (nullable)}`
(`auth.yaml:515-528`). No parameters; no pagination.

## 2 · Measured live (2026-12-14)

| Request | Result |
|---|---|
| no token / MERCHANT / **COMPLIANCE** | 401 / 403 / **403** |
| ADMIN | **200** `application/json`, an array of `{name, description}`, 17 roles, 3 KB, 8 ms |
| order | **creation order** (`USER, MERCHANT, ADMIN, COMPLIANCE`, then T93's probes): neither sorted nor case-insensitively sorted. The contract promises none |
| descriptions | `null` (9), `''` (1), up to 255 |
| names | as created, so including T93's server-accepted probes: `'  T93_51CA1A_P  '` (padded), `T93_51CA1A/S`, `T93_51CA1A%P`, `.`, 32 emoji; up to 64 units |
| `?page=1&size=1` | ignored: all 17 |

Every built-in role is present. The list holds roles **no SPA path can assign** (FU-T93-1): they exist and are shown.

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where: T93's section is the role catalogue, so the list belongs there |
| U2 | Order: creation order (unpromised) or sorted, as T88 sorts an account's roles |
| U3 | Padding: a name with leading/trailing spaces renders indistinguishably from its trimmed twin |
| U4 | Freshness: a role T93 just created should appear without a reload |
