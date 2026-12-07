<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T73 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

## 0 · Phase 0's main unknown, settled by the spec's own word

Phase 0 asked whether "works" requires a link to the wizard. **The spec answers it, and the answer is
no.** `agents.md:53-55` states that the wizard is

> reachable because T19 only needs an authenticated bearer token, not a privileged role

"Reachable" here is a claim about **authorization**, not navigation: an account holding only `USER` is
allowed to use the wizard. `design.md:36-37` and Q13's resolution (`package.md:404-414`) say the same.
No requirement, task or design line specifies navigation to any authenticated screen. Adding a link would
be new copy on a new surface with nothing to cite, so it is **out of scope** for T73 (§7, non-blocking).

## 1 · Business rules

| ID | Rule, as it applies to T73 |
|---|---|
| **R10** | The SPA **SHALL NOT tell the user that enrollment is required**, including for a MERCHANT or ADMIN refused for lack of it. The bootstrap path is the normal USER-level self-service wizard (Q13, D-031). |
| **R11** (context, not cited) | The wizard *is* R11's voluntary enrollment: begin → live code → ten codes shown once with acknowledgement. T73 relies on it and adds nothing to it. |
| **R9** (context, not cited) | After promotion, the second factor is challenged **inside SAS**, and the SPA resumes at the callback. The second half of the bootstrap; built and tested elsewhere. |

## 2 · Locked decisions that constrain this task

| ID | Constraint |
|---|---|
| **L5** | MFA-first for MERCHANT and ADMIN. SAS refuses an unenrolled one with the wrong-password error and does not enroll it. **Bootstrap = enroll as USER in the SPA's own wizard, then be promoted; no separate privileged-bootstrap UI.** The backend enforces the ordering (409 on grant). |
| **L2** | Login is SAS-hosted, so the SPA has no first-login step in which to enroll anyone. |
| **L14** | The route set is §4c's. `/app/account/mfa` is listed; T73 adds none. |
| **Rule 3** (`agents.md`) | All copy in the catalogue. Relevant only if T73 adds a word, and it should not need to. |
| `package.md:68-69` (scope) | *"First-login enrollment inside the SPA"* is **out**. |

## 3 · Files involved

| File | Role |
|---|---|
| `frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` | **new**, the named test (directory follows its siblings `features/mfa/*`) |
| `frontend/src/app/routes.tsx` | read: `MFA_PATH` under `RequireSession` only |
| `frontend/src/auth/RequireSession.tsx`, `app/AuthenticatedLayout.tsx` | read: the gate and layout the path passes through |
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | read: the wizard |
| `frontend/src/i18n/catalogue.ts` | read: every word on the path |
| `frontend/src/auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | read and **cite** (T28, AC5–AC8) |
| `frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | T70's `LATER_TASKS` judgement of T73; update only if T73's claim about it changes |

**No production file is expected to change.** If one must, Phase 3/4 has to show why.

## 4 · Dependencies

- `contracts/api/auth.yaml`: `POST /accounts/me/mfa/totp` (201, `BeginEnrollResponse`) and
  `POST /accounts/me/mfa/totp/confirm` (200, `RecoveryCodesResponse`), both `bearerAuth` with **no role**.
- `contracts/api/token-claims.md`, Path 1: the access token carries `roles` (effective, fresh each
  issuance) and `amr` (`["pwd"]` without MFA). **No production module reads either** (Phase 0 §2). So a
  USER-only token fixture cannot change behaviour today. The claim it supports is *"nothing on the path
  reads a role"*, and the token alone cannot prove that (§5, AC2).
- Backend D-031: `RoleService.java:46`, `:130`, `:157`; 409 `invalid-state` (`AuthzExceptionHandler.java:42-49`).
  Server behaviour, not an SPA dependency; cited so the test's premise is sourced.
- Test helpers already in the tree: `retainAccessToken`, `installBrowserRequest`, `createMemoryRouter(appRoutes, …)`,
  `APP_BASENAME`, `createI18n`.

## 5 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| **AC1** | **The path works for a USER-only account**: with a session whose token carries `roles: ["USER"]` and `amr: ["pwd"]`, `/app/account/mfa` renders the wizard, and begin → confirm → acknowledge completes with the requests the contract declares. | R10, L5 |
| **AC2** | **Nothing on the path reads a role or the second factor**: no production module on the route's import graph reads `roles`, `authorities`, `amr` or `acr`. A behavioural check alone cannot show this, because a role-reading branch could happen to pass for `USER`. **Cite T28 AC7** for production-wide role *gates*, and add only what it does not cover (reads, not just comparisons; `amr`/`acr`). | L5 |
| **AC3** | **The same wizard, unchanged, for a token that already says MERCHANT or ADMIN**: the SPA neither adds nor withholds anything by role. (Such a token is reachable only if the account enrolled first, or for an account promoted before D-031. The SPA cannot tell which.) | L5 |
| **AC4** | **No enrollment hint on the path**: no word rendered from `/app/home` through the wizard to the acknowledged codes says enrollment is *required*, or ties it to MERCHANT, ADMIN, a role or a privilege. **Cite T28 AC5/AC8** for the refusal path and the production-wide vocabulary; add the requirement and role vocabulary over the **path's rendered text and `mfa.*`**, which T28's permitted table admits. | R10 |
| **AC5** | **No privileged-bootstrap UI exists**: no route, file or screen beyond the wizard (L5's "no separate UI"). **Cite T28 AC6** (enrollment-named files); assert the route set is unchanged. | L5 |
| **AC6** | **The sequence bookkeeping stays true**: T70's judgement that T73 *"owns no word or endpoint"* on the MFA screen still holds after T73, or is updated with it. | — |

## 6 · Tests required

- **`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`**: AC1–AC6, new.
- **`sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy`**: T28, **already built**. Re-run as a
  gate, not modified unless T73 adds a word.
- Implied boundaries:
  - a USER token versus a MERCHANT/ADMIN token renders the **same** wizard (AC3; a comparison, not two
    separate snapshots);
  - the requirement and role vocabulary scan must **flag a sentinel** (`assertion-over-an-empty-set`);
  - the import-graph scan must **find the MFA screen** in its set before asserting anything about the set.
- The canary row (driver probe removed) and the per-case audit, as in T71/T72.

## 7 · Open questions

**None blocking.**

| | |
|---|---|
| `OQ-T73-1` (non-blocking) | **No navigation to the wizard.** The spec specifies none, and R10/L5's "reachable" is authorization (§0). Whether the product wants a link from Account or Home is a design decision for the owner. Adding one inside T73 would be scope beyond the task. |
| `OQ-T73-2` (non-blocking, not T73's) | `auth.yaml` declares only `204` for `assignRole`, while the server answers **409 `invalid-state`** under D-031. That belongs to the R27 admin tasks. |
| Carried | The two spec defects (R11–R13 "Blocked on Q1"; `design.md:128-129`), `FU-T71-1`, `OQ-T72-1/2`. |
