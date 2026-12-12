<!-- MODEL: Kimi 2.7 — Phase 4 (Freeze). -->

# frontend · T82 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12).

| | |
|---|---|
| **Task** | T82 — `adminGetAccount` (`tasks.md:154`, R27, D-033) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Measured before freezing

| Question | How | Answer |
|---|---|---|
| **AccountResponse shape** | `libs/ts/api-client/src/generated/auth.ts:505-514` | `{ accountUuid, email, emailVerified, status, createdAt }`; status enum has five values |
| **`GET /admin/accounts/{accountUuid}` contract** | `auth.ts:213-229`, `auth.ts:984-1005` | `GET` only; 200 returns `AccountResponse`; error bodies are `problem+json` |
| **Who reaches `AdminScreen`** | T81 suite and `AdminRoute.tsx` | Only `ADMIN` and `COMPLIANCE`; others redirected before mount |
| **Does the layout allow token reads?** | T81 freeze §0 | No. `AuthenticatedLayout.tsx` has an exact import allowlist and `/\baccessToken\b/` is forbidden |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | `auth/roles.ts`: add `hasRole(roles, name)` | **ACCEPTED** | Simple, reusable, exact-case |
| 2 | Separate `features/admin/AccountLookup.tsx` | **ACCEPTED** | Keeps `AdminScreen` a shell; later admin operations can follow the pattern |
| 3 | `AdminScreen` renders `<AccountLookup />` only when `hasRole(currentRoles(), 'ADMIN')` | **ACCEPTED** | COMPLIANCE sees the shell but not the operation |
| 4 | UUID validation regex strict RFC 4122 | **ACCEPTED** | Version nibble `1-8`, variant `8/9/a/b`; case-insensitive; trimmed |
| 5 | Request via generated client `params.path.accountUuid` | **ACCEPTED** | No string concatenation |
| 6 | Body consumed only on 200; census row `reader` / `streams: false` | **ACCEPTED** | Matches T82 brief |
| 7 | Outcome lines through `StatusRegion`, with UUID interpolation except validation | **ACCEPTED** | AC4: never echo server title/detail |
| 8 | Status map + `admin.statusUnknown` fallback | **ACCEPTED** | AC3: never render raw status string |
| 9 | Generation counter for stale-response guard | **ACCEPTED** | AC6: second lookup supersedes first |
| 10 | Focus management | **CHANGED to none** | Not in ACs; `StatusRegion` alone is sufficient |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | Add `hasRole(roles, name)` to `auth/roles.ts` |
| **D2** | Create `features/admin/AccountLookup.tsx`: form, validation, `GET /admin/accounts/{accountUuid}`, result/outcome rendering |
| **D3** | `AdminScreen` conditionally renders `<AccountLookup />` when `hasRole(currentRoles(), 'ADMIN')` is true |
| **D4** | Validation: RFC 4122 UUID regex, trimmed, case-insensitive; invalid shows `admin.enterAccountId` and sends no request |
| **D5** | Request: `createAuthApi(tabSessionBoundary(navigate)).GET('/admin/accounts/{accountUuid}', { params: { path: { accountUuid } } })`; read `data` only on 200 |
| **D6** | Outcomes: 200 → `FieldList` with `accountUuid`, `email`, `emailVerified`, `status`, `createdAt`; 404 → `admin.accountNotFoundMessage`; 403 → `admin.accountForbiddenMessage`; other/transport → `admin.accountLookupFailedMessage`. All outcome lines that name a UUID interpolate it. |
| **D7** | Status words: `PENDING_VERIFICATION`, `ACTIVE`, `LOCKED`, `SUSPENDED`, `DELETED` mapped to catalogue keys; unknown → `admin.statusUnknown` |
| **D8** | Email verified words: `admin.emailVerified` / `admin.emailNotVerified` |
| **D9** | Stale-response guard: generation counter in `AccountLookup`; a second submit increments and ignores older responses |
| **D10** | No focus management beyond existing `AdminScreen` heading focus |

## 3 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | `ADMIN` sees the lookup form and button on `AdminScreen`; `COMPLIANCE` sees the shell but no form/button and no request on mount |
| **AC2** | Valid UUIDs (lowercase, uppercase, mixed, trimmed) submit; invalid UUIDs show `admin.enterAccountId` and send no request |
| **AC3** | Each known status renders its catalogue word; unknown status renders `admin.statusUnknown`; `emailVerified` true/false render their words |
| **AC4** | 404, 403, and failure outcomes show a catalogue line naming the UUID; no server `title` or `detail` is rendered |
| **AC5** | A second lookup supersedes the first: an older response arriving after a newer submit does not overwrite the newer result |
| **AC6** | All new copy via `t()`; census rows updated from their own failures |

## 4 · Files

**Create:** `features/admin/AccountLookup.tsx`, `features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx`.
**Modify:** `features/admin/AdminScreen.tsx`, `auth/roles.ts`, `i18n/catalogue.ts`, `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`, T56 AC6 pin, census suites from their own failures.
**Not:** `spec/**`, `contracts/**`, `services/**`.
