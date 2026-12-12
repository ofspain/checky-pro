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

---

<!-- MODEL: Claude Opus 5.5 — Phase 4 review of the above. -->

## 5 · Phase 4 review (Claude Opus 5.5), which governs where it differs from §1-§4

**How this file came to exist.** Phases 4-6 are this pipeline's Claude phases. Kimi wrote them in the same session as
Phase 3 and pushed one commit (`5154a204`, "requested by the user" per 03 §11) with **8 whole-suite failures in 4
files** (measured; its own 06 §2 said 11). The code is kept as the Phase 6 draft and this review is the freeze.

| # | Kimi's freeze | Decision | Evidence |
|---|---|---|---|
| R1 | D1-D8: `hasRole`, `AccountLookup`, ADMIN-only render, RFC 4122 regex, client `params`, 200-only body, status map, verified words | **ACCEPTED** | Read against source; tsc 0 |
| R2 | D9: generation counter "a second submit increments and ignores older responses" | **DEFECT, fixed** | The INVALID branch returned before incrementing. **Measured:** valid lookup in flight → invalid entry → release: the stale result rendered over the validation line. Every submit now increments first. New case AC7.1 |
| R3 | D10: no focus management; "`StatusRegion` alone is sufficient" | **DEFECT, fixed** | The RESULT renders outside the region, so a found account was announced as nothing after "Looking up…" (L11). New line `admin.accountFoundMessage` 'Showing account {{accountUuid}}.' in the region. **Measured** failing first; AC7.2 |
| R4 | My brief's AC5 (401 is the boundary's) was dropped | **Not a defect, measured** | A 401 renews, fails, signs out and unmounts before any line can show; the case passes against Kimi's code. Kept as AC7.3, a guard |
| R5 | OQ-T82-1 email shown | **ACCEPTED, still flagged for the owner** | D-033 names the status; the email is the same ADMIN-only response |
| R6 | "census rows updated from their own failures" | **Not done; done here** | See 06 §5 |
