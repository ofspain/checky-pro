<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T81 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Statement** | *"Users without ADMIN or COMPLIANCE do not see the admin area. Verifies `adminAreaHiddenFromOtherRoles`."* (`tasks.md:153`) |
| **Followed by** | T82-T93+: one task per admin operation, each `adminOperation_<op>_matchesRoleMatrix` |

## 1 · What exists

| Thing | Fact |
|---|---|
| `/app/admin` | Declared in `AUTHENTICATED_ROUTE_PATHS` (`routes.tsx:133`) with **no element**: it renders the layout's banner and nothing else, **for every role** |
| Navigation | **None.** `AuthenticatedLayout` renders a `Banner` with Sign out and the `Outlet`; `HomeScreen` a heading and a line. No screen links to another authenticated screen |
| Roles in the SPA | **Never read.** Nothing decodes the access token |
| Access token | `auth/accessToken.ts`: one module-level value, in memory only (L3, L16); replaced on renewal |

## 2 · Measured live (2026-12-12, fresh accounts, through the edge)

| Account | Access token `roles` | `/userinfo` | ID token | `GET /admin/roles` |
|---|---|---|---|---|
| ADMIN | `["ADMIN"]` | `{sub}` only | no roles | **200** |
| MERCHANT | `["MERCHANT"]` | `{sub}` only | no roles | **403** |
| USER | **`[]`** (USER is implicit, never listed) | `{sub}` only | no roles | **403** |

**The access token's `roles` claim is the only client-visible source of roles**, and it is a **contract** claim:
`token-claims.md:25` (*"effective, template-expanded RBAC role names, as a flat JSON array of strings"*) and `:48`
(*"resolved fresh on every token issuance"*). `design.md:182` permits the SPA to depend on claims in that table.
`AccountResponse` (`auth.yaml:730-746`) carries no roles.

**Not measured:** a COMPLIANCE token. `bin/dev-account` offers USER, MERCHANT and ADMIN only; `bin/grant-role` accepts
COMPLIANCE.

## 3 · Unknowns

| # | |
|---|---|
| U1 | **What "the admin area" is** when the SPA has no navigation: the `/app/admin` screen, and an entry point to it |
| U2 | **What a non-admin sees at `/app/admin`** (typed or bookmarked): redirect home, or a not-found |
| U3 | Reading the roles: decode the JWT payload the tab already holds, display-only; the server enforces every operation anyway |
| U4 | **Roles change on renewal** (resolved per issuance): the area must follow the current token, not a copy |
| U5 | A malformed token, or a missing or non-array `roles`: treat as no roles |
| U6 | A COMPLIANCE token, unmeasured |
