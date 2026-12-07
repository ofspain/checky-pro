<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T73 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Named tests** | `privilegedBootstrapPathEnrollsWithoutEnrollmentHint` (new); `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` (T28, **built**) |
| **Produces** | `artifacts/00-repository-understanding.md` |

## 1 · Read this first: T73 builds no new screen, and most of its claim is already tested

The "chosen path" is not open. Q13 was resolved on 2026-10-08 (option (a), `auth-decisions.md` D-031), and
L5 (`design.md:27-37`) states it:

> an account enrolls while it still holds only `USER` (the SPA's own wizard, no MFA required there …), and
> only afterward does an admin grant MERCHANT/ADMIN … there is no separate "privileged bootstrap" UI.

`package.md:69` puts *"First-login enrollment inside the SPA"* **out of scope**. So T73 asks the
suite to prove two things about screens that already exist:

1. **"works"**: a signed-in account holding only `USER` can reach `/app/account/mfa` and complete
   begin → confirm → acknowledge. That is T66, T67, T68 and T70, all built.
2. **"shows no enrollment hint"**: nothing on that path, or on the refusal path, says enrollment is
   *required* or ties it to a role.

**Half of (2) is already T28's.** `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` (1729
lines) has AC5 (no production module names enrollment outside a permitted table), AC6 (no
enrollment-named file), AC7 (*"nothing gates a failed sign-in on an account state or a role"*) and AC8
(no catalogue string mentions enrollment, a factor, a code or a lockout). Under
`nothing-asserts-this-vs-here`, T73 must **cite** those and add only what they do not reach.

## 2 · The architecture this task sits in

- **Routing** (`app/routes.tsx`): `MFA_PATH = 'account/mfa'` (`:119`) is one of the eleven
  `AUTHENTICATED_ROUTE_PATHS`. It renders under `RequireSession` → `AuthenticatedLayout`
  (`:198-214`). **The gate is session-only. Nothing reads a role.**
- **`AuthenticatedLayout`**: a `Banner` with a sign-out `ActionButton` and an `<Outlet />`. **No
  navigation of any kind.**
- **`HomeScreen`**: a heading and one line of text. **No link to the wizard.**
- **`MfaEnrollmentScreen.tsx`** (843 lines): begin (T66) → confirm (T67) → codes + gate (T68/T70); disable
  (T71); regenerate (T72). Its header (`:21-26`) already names L5 and says *"a broken begin-step blocks
  every future merchant"*.
- **Identity**: SAS-hosted login (L2). The token is held in memory (L3). Profile data comes from
  `/userinfo`, and account status from `GET /accounts/me` (R20). **No production module reads
  roles or authorities**: `grep -i 'roles|authorities'` over `frontend/src` non-test files hits only a
  comment in the MFA screen.

## 3 · The backend, read rather than assumed

`services/auth`, read from source because the local stack is **down** (the Docker daemon isn't running):

| Fact | Where |
|---|---|
| `MFA_GATED_ROLES = Set.of("MERCHANT", "ADMIN")`; `assignRole` and `assignRoleTemplate` both call `requireConfirmedMfaIfGated` | `RoleService.java:46`, `:130`, `:157` |
| Refusal is **409**, `type` = `ProblemTypes.INVALID_STATE`, title *"Account does not permit this transition"* | `AuthzExceptionHandler.java:42-49` |
| T19's MFA endpoints need only an authenticated bearer (no role) | L5; Q13 resolution, `package.md:404-414` |
| SAS refuses an unenrolled MERCHANT/ADMIN with the wrong-password error (T20) | L5; R10 |

**Not measured live.** T72's Phase 4 measured its endpoint against the running stack. If T73's freeze
depends on an end-to-end fact (for example, that an enrolled USER promoted to MERCHANT then gets the SAS
TOTP challenge), Phase 4 must bring the stack up and measure it.

## 4 · What already exists that T73 touches

| Exists | Owner | T73's relation |
|---|---|---|
| `/app/account/mfa` route, session-gated only | T40/T66 | **evidence for "works"**: needs a test that holds with a USER-only session |
| Begin / confirm / acknowledge flow | T66, T67, T68, T70 | the path itself; behaviour already pinned per step |
| Catalogue `mfa.*` | T66–T72 | **measured:** no `mfa.*` value mentions merchant, admin, role, privilege, "required", "must" or "mandatory" |
| T28's enrollment-vocabulary scan + permitted table | T28 (extended T66–T72) | covers the refusal path and production-wide vocabulary; **cite** |
| T28 AC7 role-gate scan | T28 | already forbids role-shaped comparisons in production source; **cite** |
| T70's union table naming T73 as a later task that owns no word here | T70/T72 | T73 must keep that true, or update it if T73 adds copy |
| Sign-in TOTP challenge inside SAS (R9) | `loginChallengeRunsInsideSasFlowAndResumesAtCallback` | the *second* half of the bootstrap (after promotion), already built |

**New:** only `features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` (name per
`package.md:196`; directory not yet decided). No production change is evident yet, and §7 says what could
change that.

## 5 · Established patterns to follow

- **Drivers assert what they reached** before any negative claim (T69/T72's canary lesson).
- **Scans strip comments** when they assert what code *does*, and read raw when they assert documentation.
- **Negative assertions are probed with a sentinel** (`assertion-over-an-empty-set`). T72's Phase 10
  found a guard satisfied by a string fragment.
- **Fixtures carry only measured server shapes** (`fixtures-can-assert-unsent-shapes`).
- **Copy lives in the catalogue**. A new key means updating T28's permitted table and T70's union, both
  directions.
- One mutation harness per task, copied from the previous one (`07-mutation-harness.py`, 37th copy).
  Commit tests before mutating. The canary is mandatory.

## 6 · Testing conventions

Vitest + jsdom on the host. The frontend has no JUnit, Testcontainers, fixed `Clock` or ArchUnit; the
template's backend wording does not apply. Transport is stubbed per suite (`installTransport` /
`installBrowserRequest`). The token is set with `retainAccessToken`. Routing goes through
`createMemoryRouter(appRoutes, …)` at `APP_BASENAME`. Gates: named suite, whole suite (baseline 2659/2659,
57 files), `tsc --noEmit`, `oxlint src`, the harness, and the per-case audit.

## 7 · Known gaps and unknowns

| | |
|---|---|
| **Is the wizard reachable without typing a URL?** | **I do not know whether "works" requires it.** Today nothing links to `/app/account/mfa`: no navigation in the layout, nothing on Home or Account. The spec specifies no navigation anywhere (`grep` of `design.md`, `requirements.md` and `tasks.md`). An account that can only reach the bootstrap path by knowing its URL arguably doesn't have a path that "works". But a link is copy and a new surface, and it has to be argued from the spec in Phase 1, not assumed. |
| **What counts as an "enrollment hint"?** | R10 says the SPA *"SHALL NOT tell the user that enrollment is required"*. On the refusal path, T28 has settled it. On the wizard itself, a voluntary "set up two-factor authentication" is not a hint that it is *required*. Phase 1 must state where the line is. |
| **What the token says about roles** | `token-claims.md` not yet read for T73. Relevant only if a case needs a USER-only token fixture to mean something. Today nothing reads the claim, so a role in the fixture cannot change behaviour. Phase 1 should say whether that makes the "USER-only" framing a real claim or decoration. |
| **`assignRole`'s 409 is not in `auth.yaml`** | `auth.yaml:440-451` declares only `204`. A contract gap for the R27 admin tasks, **not** T73's. Recorded for the owner. |
| **Live measurement** | Docker is down. See §3. |
| **Carried** | Spec defects (R11–R13 "Blocked on Q1"; `design.md:128-129`), `FU-T71-1`, `FU-T43-2`, `OQ-T72-1/2`. |
