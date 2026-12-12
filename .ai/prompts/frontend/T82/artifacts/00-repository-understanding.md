<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T82 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T82 — adminGetAccount (R27) |
| **Statement** | *"adminGetAccount. Verifies `adminOperation_adminGetAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:154`) |
| **R27** | ADMIN is offered `adminGetAccount`; COMPLIANCE is **not** (its four are suspend, reinstate, unlock, audit). *"Lookup is by `accountUuid`, since no search operation exists."* (`requirements.md:96-98`) |
| **L4 / D-033** | The status view is a deliberate, authenticated disclosure to ADMIN; L4's uniform-copy rule does not extend to it (`design.md:21-26`, `services/auth/docs/architecture/auth-decisions.md:424-`) |

## 1 · What exists

| Thing | Fact |
|---|---|
| Admin area | T81: `AdminRoute` → `AdminScreen` shell (heading + one line) for ADMIN and COMPLIANCE |
| Roles in the SPA | `auth/roles.ts`: `currentRoles()`, `canSeeAdminArea`, `useCanSeeAdminArea` |
| Contract | `GET /admin/accounts/{accountUuid}`, `bearerAuth: [ADMIN]`, `AccountUuidPath` `format: uuid`, **only `200` declared** → `AccountResponse {accountUuid, email, emailVerified, status, createdAt}` (`auth.yaml:268-282`, `730-746`) |
| L4 pin | T56's AC6 (`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`) fails when any production module fetches `/admin/...`: **written to fail at exactly this task** |

## 2 · Measured live (2026-12-12, fresh accounts, through the edge)

| Caller → request | Result |
|---|---|
| ADMIN → a MERCHANT's UUID | **200** `application/json`, all five fields (email included) |
| ADMIN → own UUID | 200 |
| **COMPLIANCE** → same | **403** `problem+json` `forbidden` |
| MERCHANT → same | 403 |
| ADMIN → well-formed unknown UUID | **404** `problem+json`, `type: …/not-found`, `title: "Account not found"` — **not in the contract** |
| ADMIN → `not-a-uuid` | **500** `internal-error` (the same defect as OQ-T79-3 on `DELETE /api-keys`) |
| no token | 401 |

## 3 · Unknowns

| # | |
|---|---|
| U1 | Where the lookup lives: a form on `AdminScreen`, shown only when the roles include ADMIN |
| U2 | **Which fields to show.** D-033 names the **status**; the response also carries **email** (PII). R27 names the operation, not the fields |
| U3 | A malformed UUID: validate before sending (the server 500s) |
| U4 | 404 handling (undocumented), 403 (roles changed since the token… or a stale link), 401 (boundary), other |
| U5 | Display of `createdAt` (T77's `Timestamp`) and `emailVerified` / `status` (catalogue words, not raw enums) |
| U6 | The matrix test: "matches role matrix" means offered to ADMIN, **not** to COMPLIANCE, nor anyone outside the area |
