<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T85 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T85 — adminSuspendAccount (R27) |
| **Statement** | *"adminSuspendAccount. Verifies `adminOperation_adminSuspendAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:157`) |
| **R27** | **ADMIN and COMPLIANCE** are both offered `adminSuspendAccount` (`requirements.md:89-97`). The first operation shared by both roles |
| **Owner decision (2026-12-13, OQ-T84-4)** | **COMPLIANCE gets an ID-only action form**: it types an account ID and picks the action, with confirmation; it **never sees the account's details**, so D-033's ADMIN-only status view stays intact. ADMIN keeps the lookup |

## 1 · What exists

| Thing | Fact |
|---|---|
| Admin area | T81 shell for ADMIN and COMPLIANCE. `AdminScreen` renders `AccountLookup` only when `hasRole(currentRoles(), 'ADMIN')`; COMPLIANCE sees the heading and explanation only |
| ADMIN actions | T84's action table in `AccountLookup.tsx` (`activate`, `delete`): availability by shown status, T79 step, shared in-flight guard, generation, announced and focused outcome |
| Contract | `POST /admin/accounts/{accountUuid}/suspend`, `bearerAuth: [ADMIN, COMPLIANCE]`, **only 200** → `AccountResponse` (`auth.yaml:313-328`) |
| Backend | `Account.suspend()`: refuses `SUSPENDED` and `DELETED`; otherwise `→ SUSPENDED` (`Account.java:81-87`) |
| Pins this task meets | T56 L4 pin: `/admin/` literals of **one module**, now three paths. A second module (the COMPLIANCE form) **fails it as written**. T28's D-033 control: `AccountLookup` imported by `AdminScreen` alone, under the ADMIN gate |

## 2 · Measured live (2026-12-13, fresh accounts)

| Caller → request | Result |
|---|---|
| no token | 401 |
| MERCHANT → another account | 403 |
| **COMPLIANCE → unknown UUID** | **404** `not-found` (undocumented). COMPLIANCE can tell whether an ID exists |
| COMPLIANCE → `not-a-uuid` | 500 (as OQ-T82-3) |
| **COMPLIANCE → ACTIVE** | **200** `application/json`, **the full `AccountResponse`: email, verification, status, createdAt** |
| COMPLIANCE → same again | 409 "cannot suspend while SUSPENDED" |
| ADMIN → PENDING_VERIFICATION | 200 `SUSPENDED` |
| ADMIN → ACTIVE | 200 |
| COMPLIANCE → DELETED | 409 "…while DELETED" |
| **COMPLIANCE → `GET` the same account** | **403** (unchanged: no lookup) |
| The suspended account's own token | `GET /accounts/me` 200 (`SUSPENDED`); `POST /api-keys` **409** "cannot create an API key while SUSPENDED" |

## 3 · Unknowns

| # | |
|---|---|
| U1 | **ADMIN:** Suspend on the lookup result, offered for `ACTIVE`, `LOCKED`, `PENDING_VERIFICATION` (the server refuses the other two). Third entry in T84's table |
| U2 | **COMPLIANCE:** a new form (a new module). Its 200 carries details the decision says COMPLIANCE never sees: **the SPA must not render the body** for COMPLIANCE, only a line naming the ID |
| U3 | **What COMPLIANCE's outcome lines may say.** 404 (no such account) and 409 (cannot be suspended now) both tell COMPLIANCE something about an account. The server already tells it; the copy can say less than the server, never more |
| U4 | Shared code: UUID validation, the T79 step, the in-flight guard, the announced outcome. Two components, one set of rules |
| U5 | T56's pin (one module) and T28's D-033 control must admit the form, and keep the lookup ADMIN-only |
| U6 | Does ADMIN also get the ID form? Nothing requires it; ADMIN has the lookup |
