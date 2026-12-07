<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T73 · Phase 2 — Task Implementation Brief

## Task

**T73: Privileged bootstrap path.** *"The chosen path for unenrolled MERCHANT and ADMIN accounts works and
shows no enrollment hint."* Verifies `privilegedBootstrapPathEnrollsWithoutEnrollmentHint`. Cites R10, L5.

## Purpose

Prove, in one named suite, that L5's chosen bootstrap path holds in this SPA. A future MERCHANT or ADMIN
enrolls in the ordinary wizard while still a USER, the SPA cannot gate that on a role, and nothing on the
path tells anyone enrollment is *required*. A regression here makes every future privileged account
unpromotable (D-031 refuses the grant) or leaks the reason for a refusal R10 keeps uniform.

**Correction to Phase 1, measured in this phase.** Phase 1's AC1 and AC3 framed "USER-only" and
"MERCHANT/ADMIN" as **token fixtures**. That framing is decoration:

- the access token is opaque to the SPA, and no production module decodes it (test fixtures are
  plain strings such as `'a-token-this-tab-holds'`);
- the ID token is decoded for `nonce` **only** (`auth/idTokenNonce.ts:119`; `idToken.ts` only holds and
  hands back the string);
- `AccountResponse` (`auth.yaml:730`) has **no roles field**: `accountUuid, email, emailVerified, status,
  createdAt`;
- `grep -E '\.roles|'roles'|"roles"|authorities'` over production `frontend/src` finds **nothing**.

**No channel carries a role into the SPA**, so a fixture that "says MERCHANT" cannot differ from one that
says USER. Phase 1's AC3 is dropped. Its claim is a property of the **source**, so AC2 proves it there.

## Scope

**In:** one new suite; behavioural proof the wizard completes under an ordinary session; source proof that
no role or factor reaches the path; requirement and role vocabulary over the path's words; route-set and
bookkeeping pins.
**Out:** any production change; navigation to the wizard (`OQ-T73-1`); the SAS-side refusal (T28) and the
SAS-side challenge (R9's suite); the admin role grant and its 409 (R27 tasks, `OQ-T73-2`); first-login
enrollment (`package.md:68-69`).

## Business Rules

- **R10**: the SPA SHALL NOT tell the user enrollment is required. The bootstrap path is the USER-level
  wizard (Q13, D-031).

## Locked Decisions

**L5** (bootstrap = USER-level wizard, then promotion; no separate UI) · **L2** (SAS-hosted login, so there is no
SPA first-login step) · **L14** (route set unchanged) · Rule 3 (copy in the catalogue; T73 should add none).

## Dependencies

`auth.yaml`: `POST /accounts/me/mfa/totp` (201), `POST /accounts/me/mfa/totp/confirm` (200), both
`bearerAuth` with no role; `AccountResponse` with no roles. Existing helpers: `retainAccessToken`,
`createMemoryRouter(appRoutes)`, `APP_BASENAME`, `createI18n`, and a transport stub in the shape T66–T72 use.

## Inputs

A signed-in tab (an opaque token held in memory), arriving at `/app/home` and then `/app/account/mfa`. Measured
201 and 200 replies for begin and confirm, with shapes copied from the fixtures T66/T67 pinned.

## Outputs

None in production. The suite's verdicts.

## State Changes

None.

## Files to Create

`frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx`

## Files to Modify

None expected. If AC6 shows T70's `LATER_TASKS` wording about T73 is no longer true, update that one
sentence and its pin, and nothing else.

## Files NOT to Modify

All production files under `frontend/src` · T28's suite (cite it; do not widen its table, because T73 adds no
word) · `spec/**` · `contracts/**`.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | **The path completes under an ordinary session**: from `/app/home`, `/app/account/mfa` renders the wizard, and begin → live code → ten codes → acknowledge completes, sending exactly the two contract requests and nothing role-shaped. |
| **AC2** | **No role or factor can reach the path**: across the production import graph of `MfaEnrollmentScreen`, `RequireSession`, `AuthenticatedLayout` and `HomeScreen`, no module reads `roles`, `authorities`, `amr` or `acr`, and none decodes the access token. The graph is **probed**: it must contain the screen and the gate before any negative holds. **Cites T28 AC7** for production-wide role *comparisons*. AC2 adds *reads*, the factor claims, and the decode. |
| **AC3** | **No enrollment hint on the path**: the rendered text of every view from home to the acknowledged codes, and every `mfa.*` catalogue value, contains no requirement word (*required, must, mandatory, need to*) and no role word (*merchant, admin, privileged, role*). The scan **flags a sentinel** of each kind first. **Cites T28 AC5/AC8** for the refusal path and the production-wide enrollment vocabulary. |
| **AC4** | **No privileged-bootstrap UI**: the authenticated route set is exactly §4c's, with no bootstrap or first-login path, and `MFA_PATH` is the only MFA route. **Cites T28 AC6** for enrollment-named files. |
| **AC5** | **The bookkeeping stays true**: T70's judgement that T73 *"owns no word or endpoint"* on the MFA screen still holds; the MFA paths the screen names are still exactly three. |

## Required Tests

`privilegedBootstrapPathEnrollsWithoutEnrollmentHint` (AC1–AC5). `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy`
(T28) re-run unmodified as a gate. Mutation harness (37th copy) with a canary on the AC1 driver probe, and a
per-case audit.

## Constraints

- **Security:** fixtures hold no real secret; codes are disjoint synthetic values; nothing is written to storage.
- **Module boundaries:** AC2's scan is **scoped to this path's import graph, not the whole tree**, because
  R27's admin area (later tasks) will legitimately read roles. A tree-wide ban would be refuted by the
  spec, not by a defect.
- **Vacuity:** every negative is preceded by a probe that its set is non-empty (drivers assert what rendered;
  scans flag a sentinel; the graph contains its roots).
- **Comments:** scans of what code *does* strip comments. The MFA screen's header **names L5, MERCHANT and
  ADMIN in prose** (`MfaEnrollmentScreen.tsx:21-26`), and AC3 must not be satisfied or tripped by it.
- **Null handling:** a missing catalogue section must fail AC3, not empty it.

## Open Questions

No blockers. `OQ-T73-1` (no navigation to the wizard; spec specifies none) and `OQ-T73-2` (`assignRole`'s 409
undeclared; R27's) are recorded, non-blocking.
