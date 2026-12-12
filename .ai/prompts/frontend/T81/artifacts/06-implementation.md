<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T81 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `auth/roles.ts` (**new**) | `currentRoles()` reads `accessToken.current()` per call, decodes the payload (base64url, padding, UTF-8 through `TextDecoder`), returns string entries of `roles` or `[]` on anything malformed; `canSeeAdminArea` exact `ADMIN` / `COMPLIANCE`; `useCanSeeAdminArea()` = `useLocation()` + the two |
| `features/admin/AdminRoute.tsx` (**new**) | `useCanSeeAdminArea() ? <AdminScreen /> : <Navigate to={`/${HOME_PATH}`} replace />` |
| `features/admin/AdminScreen.tsx` (**new**) | `Screen`, focused `Heading`, `Text` |
| `app/routes.tsx` | `ADMIN_PATH = 'admin'` (in place of the literal); `admin` gets `<AdminRoute />` |
| `app/AuthenticatedLayout.tsx` | `showAdmin = useCanSeeAdminArea()`; `TextLink` to `` `/${ADMIN_PATH}` `` before Sign out |
| `i18n/catalogue.ts` | `shell.admin` 'Admin'; `admin.heading` 'Administration'; `admin.explanation` 'Account and role tools will appear here.' (key renamed from Kimi's `welcome`: the line welcomes nobody) |

## 2 · The census: 24 failures in 12 files, each read before it was edited

| Suite | What failed | Resolution |
|---|---|---|
| `publicRouteSetIsExactlyTheDeclaredSet`, `routesResolveUnderAppPrefixOnly`, `failedRenewalTriggersCleanReauth` | attached-route lists | `admin` / `ADMIN_PATH` added; T40's "behind the guard" loop now covers it |
| `screensRenderThroughDesignSystemPrimitivesOnly` | render sites 16 → **17**, union 39 → **40**, key set +3 | from the failing lines; `AdminRoute` imports no primitive, so it is not a render site |
| three witness suites | quoted "sixteen" / "thirty-nine" | "seventeen" / "forty" |
| **`emailVerifiedClaimIsNotAccountState`** (T19) and **`profileIsReadFromUserinfo…`** (T30, T31) | **"exactly one file decodes a token"** | **A second allowlist row, `auth/roles.ts`, reads `roles`.** Both suites now loop over every row, so T19's `email_verified` bound and T30/T31's PII and status bounds run over the new decoder too; T30's upper/lower bound (every form present, claim present) holds per row |
| **`identityErrorsIndistinguishable…`** (T28) and **`sasRefusalForUnenrolled…`** (T29) | **"no role-shaped comparison in production source"**: `typeof role === 'string'` and `.includes('ADMIN'` in `roles.ts` | The first was a **false hit on a name**, so the filter variable is now `entry`. The second is R27's gate: **`PERMITTED_ROLE_GATES`**, one row (file, hit, count 1), budgeted so a second comparison, even in the same file, is still reported; plus a lower-bound control per suite |
| **`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`** (T70, L5) | **"nothing on the bootstrap path can tell a USER from a MERCHANT"**: the layout imports `'../auth/roles'`, and `roles.ts` decodes | **Exempted exactly that edge and pinned what keeps L5 true**: a new case asserts `roles.ts` is on the path, names neither `MERCHANT` nor `USER`, answers `false` for `[]`, `["USER"]`, `["MERCHANT"]` and both, and that the layout imports only `useCanSeeAdminArea` from it |
| `unauthenticatedRoutesRedirectToSignIn` (T41, T42) | (a) "a session is not redirected from any path": `admin` now redirects a plain session; (b) the import allowlist; (c) **"the layout spells 'Admin'"** | (a) `sessionTokenFor(path)` gives the admin path a token with `roles: ["ADMIN"]` (these loops are about the session gate), and the banner text there is `Admin` + `Sign out`; (b) `'../auth/roles'`, `'./routes'` added, the `accessToken` bar unchanged; (c) **a substring test fired on `showAdmin` / `useCanSeeAdminArea`**, which are names. Now bounded to non-identifier context, with three controls (JSX text and a literal are caught, a name is not) |
| `accountStatesProduceIdenticalOutcomes…` (T56, L4) | regex for the `'admin'` literal | asserts `ADMIN_PATH = 'admin'` and that it sits in `AUTHENTICATED_ROUTE_PATHS`; the comment records that L4's carve-out stays inert because **nothing fetches `/admin/`**, and that changes at T82 |
| `returnTargetOutsideAllowlist…` (T24) | "honours `/admin` through a sign-in" landed home | that case signs in with an ADMIN access token: honouring the target is T24's, the role redirect is T81's |

## 3 · The named suite: 15 cases

| AC | Cases |
|---|---|
| AC1 | link + follow + focus (ADMIN, COMPLIANCE, MERCHANT+ADMIN); direct arrival |
| AC2 | no trace on home (six role sets); `/app/admin` → home, `REPLACE`, **a MutationObserver records every `<h1>` ever inserted and the admin heading is never among them** |
| AC3 | ten unreadable tokens → `[]`, no throw; control (readable twins); render; base64url `-` `_`, unpadded, non-ASCII (fixture asserts it exercises all three) |
| AC4 | demotion and promotion, each at the next navigation |
| AC5 | source (no module `let`, no storage, console, cookie, channel; token read inside `currentRoles`); every console method spied (>15) across all arrivals; exact-name decisions |
| AC6 | catalogue use; `tasks.md:153` record |

## 4 · Measured along the way

The first run of the named suite caught **24 `console.error` calls** in the console-spy case: React's "testing environment
is not configured to support act(...)". The file had not set `IS_REACT_ACT_ENVIRONMENT`. Set, and AC5's spy is now
the reason that warning cannot return unnoticed.

## 5 · Gates

Named **15 / 15**; whole **2801 / 2801**, 65 files; `tsc` 0; `oxlint` 0.
