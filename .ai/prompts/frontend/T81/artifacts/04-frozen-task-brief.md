<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T81 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12).

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Measured before freezing

| Question | How | Answer |
|---|---|---|
| **A COMPLIANCE token** (OQ-T81-3) | `dev-account`'s flow with COMPLIANCE allowed (scratch copy; the script is unchanged), through the edge | `roles: ["COMPLIANCE"]`; `GET /admin/audit` **200**, `GET /admin/roles` **403** (R27's matrix, server side) |
| **Kimi §5 `<Navigate to={HOME_PATH}>`** (relative `'home'`) inside route `admin` | jsdom probe, `createMemoryRouter` with the app's shape (basename `/app`, pathless gate and layout) | Lands at **`/app/admin/home`**, a 404. **`'/home'` lands at `/app/home`.** Every existing link already writes `` `/${PATH}` `` |
| **Kimi §2/§6 "derived roles change automatically on the next render"** | Same probe: a pathless layout with no router hooks, counted across a navigation | The layout renders **0 times** on navigation. A link computed in `AuthenticatedLayout` is computed once per mount and **goes stale** after a token change |
| Can the layout read the token? | `unauthenticatedRoutesRedirectToSignIn.test.tsx:795-812` | **No.** Its imports are an exact allowlist and `/\baccessToken\b/` is forbidden in it |
| May a second file decode a token? | `emailVerifiedClaimIsNotAccountState.test.ts:304-347` | Today **exactly one** (`auth/idTokenNonce.ts`, reads `nonce`). T81 adds a second, `auth/roles.ts`, reading `roles` only: a row added to that allowlist from its own failure, and the "reads neither spelling of `email_verified`" check extended to it |
| What do other tokens in the tree look like? | T41's control retains `'a-token-this-tab-holds'` | Not a JWT. Must decode to `[]` without throwing (AC3) |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | `auth/roles.ts`: `currentRoles()` (base64url, padding, UTF-8, `[]` on anything malformed), `canSeeAdminArea` exact-case | ACCEPTED, no `!` assertion | — |
| 2 | `AdminScreen`: heading focused on mount, one line | ACCEPTED | `HomeScreen`'s pattern |
| 3 | Promote `ADMIN_PATH` | ACCEPTED | Second reader (the link) |
| 4 | **`<Navigate to={HOME_PATH} replace />`** | **CHANGED** to `` `/${HOME_PATH}` `` | §0: relative lands on a 404 |
| 5 | **`<TextLink to={ADMIN_PATH}>`** | **CHANGED** to `` `/${ADMIN_PATH}` `` | Resolves today only because the layout is pathless; the tree's convention is absolute |
| 6 | **`showAdmin = canSeeAdminArea(currentRoles())` in the layout** | **CHANGED** | §0: forbidden in that file, and stale. **`useCanSeeAdminArea()`** in `auth/roles.ts` calls `useLocation()` (so its caller re-renders on every navigation) and returns `canSeeAdminArea(currentRoles())`. The layout imports the hook, not the token |
| 7 | AC4 "renew, navigate home, link gone" | ACCEPTED, now true by design | The hook re-reads on that navigation |
| 8 | OQ-T81-3 "Yes, measured" | **Wrong**: it was not. Now measured (§0) | — |
| 9 | Catalogue `shell.admin` 'Admin', `admin.heading` 'Administration', `admin.welcome` 'Admin tools will appear here.' | **`admin.welcome` CHANGED** to **'Account and role tools will appear here.'** | The line promises nothing it cannot keep and does not repeat the heading's word |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `auth/roles.ts`: `currentRoles(): readonly string[]` reads `accessToken.current()` per call; `canSeeAdminArea(roles)` is `includes('ADMIN') \|\| includes('COMPLIANCE')`, exact; `useCanSeeAdminArea()` as §1.6 |
| **D2** | `features/admin/AdminRoute.tsx`: `useCanSeeAdminArea()` ? `<AdminScreen />` : `<Navigate to={`/${HOME_PATH}`} replace />` — the guard decides before the screen mounts |
| **D3** | `features/admin/AdminScreen.tsx`: `Screen`, focused `Heading`, `Text` |
| **D4** | Layout: `{showAdmin ? <TextLink to={`/${ADMIN_PATH}`}>{t('shell.admin')}</TextLink> : null}` before Sign out |
| **D5** | Decode is **display-only**: no signature check, nothing stored, nothing logged. The server enforces every operation (§0: 403s measured) |
| **D6** | **Recorded limit:** a sibling tab's renewal (`adopt`) changes the token without a render; the area follows at the **next navigation**. An open `/app/admin` after a demotion stays until then. Its operations would 403 |

## 3 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | `["ADMIN"]`, `["COMPLIANCE"]`, `["MERCHANT","ADMIN"]`: the banner has one link, text `shell.admin`, `href="/app/admin"`; following it renders `AdminScreen` with focus on its heading |
| **AC2** | `[]`, `["MERCHANT"]`, `["USER"]`, `["admin"]`, `["Compliance"]`, `["SUPPORT"]`: no link; `/app/admin` lands at `/app/home` with the home heading; "admin" appears in no text and no `href` |
| **AC3** | Non-JWT, two parts, bad base64url, non-JSON payload, JSON `null`, no `roles`, `roles` a string, `roles` `[1, {"x":"ADMIN"}]`: AC2's outcome, no throw. And a JWT whose payload has non-ASCII bytes still reads its roles (UTF-8) |
| **AC4** | ADMIN → retain a USER token → navigate: link gone, `/app/admin` redirects. USER → ADMIN → navigate: link appears |
| **AC5** | Source: `roles.ts` reads no storage, no `console`, holds no module-scope `let`/cache; reads `accessToken.current()` inside `currentRoles`. Runtime: no console call across AC1-AC4 |
| **AC6** | Catalogue words via `t()`; census rows from their own failures (decoder allowlist, layout imports, route render sites, catalogue key set) |

## 4 · Files

**Create:** `auth/roles.ts`, `features/admin/AdminRoute.tsx`, `features/admin/AdminScreen.tsx`,
`features/admin/adminAreaHiddenFromOtherRoles.test.tsx`. **Modify:** `app/routes.tsx`, `app/AuthenticatedLayout.tsx`,
`i18n/catalogue.ts`, census suites from their own failures. **Not:** `spec/**`, `contracts/**`, `services/**`,
`auth/accessToken.ts`, `infra/**`.
