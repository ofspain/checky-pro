<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T74 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Named test** | `apiKeyCreationRejectedWithoutMfaShowsFixedCopy` (new) |
| **Produces** | `artifacts/00-repository-understanding.md` |

## 1 · Read this first: the server cannot say *why* it refused, so the SPA cannot either

R24 (`requirements.md:80-83`): *"IF the server rejects the request because MFA is not confirmed, THEN the SPA
SHALL show fixed copy directing the user to enrollment."* Read from source, because Docker is down:

| Fact | Where |
|---|---|
| `create` validates the name first, then account state, then **role and MFA** | `ApiKeyService.java:82-84` |
| Not `ACTIVE` → `InvalidAccountStateException` (409 `invalid-state`, per T73 Phase 0) | `:211-212` |
| **Not MERCHANT → `ApiKeyNotAuthorizedException`** | `:214-215` |
| **No confirmed TOTP → the same `ApiKeyNotAuthorizedException`** | `:217-218` |
| That exception → **403**, `type` `https://checky.pro/problems/api-key-not-authorized`, title *"Not authorized to perform this action"* | `ApiKeyExceptionHandler.java:51-57`, `ProblemTypes.java:11`, `:35` |
| The exception's own Javadoc says it *"deliberately carries no detail distinguishing which precondition failed"*. It also says *"no controller/HTTP mapping yet"*, which is **stale**: the handler above maps it | `ApiKeyNotAuthorizedException.java` |

**So "rejected because MFA is not confirmed" and "rejected because not a MERCHANT" are the same response.**
The SPA has no other way to tell them apart:

- It reads no role (T73 measured this: no channel carries a role into the SPA).
- `auth.yaml` has **no read of MFA status**. The paths are begin, confirm, disable and regenerate only
  (`auth.yaml:195-267`).
- The one indirect signal, begin's 409 on a confirmed enrollment (T71), is a **write**: on an unenrolled
  account, begin creates or replaces a pending secret. Probing with it would cost the visitor their
  in-progress setup. It is not a read.

This is the task's central design question, and Phase 1 must settle it from the spec.

**Q12(c) does not settle it.** `package.md:398-403` says the MFA-not-confirmed problem type *"does not exist,
and the premise was wrong"*. Its reasoning concerns `TotpAuthenticationProvider` **at login**, which is a
different rejection from API-key creation (backend R30). The resolution is right that no such type exists,
but for the wrong path. What answers on this path is `api-key-not-authorized`, and neither `design.md:131`
nor R24's *"PROPOSED and blocked on Q12"* has been updated to say so.

## 2 · The architecture this task sits in

- **Route:** `'api-keys'` is in `AUTHENTICATED_ROUTE_PATHS` (`routes.tsx:127`), and the fall-through at
  `:215` gives it **no element**. T74 attaches the fourth authenticated element, after `HomeScreen`,
  `ChangePasswordScreen` and `MfaEnrollmentScreen`.
- **Feature directory:** `design.md:208` places it at `features/api-keys/` (*"create, list, revoke [P1]
  (R24-R26)"*). `features/` holds only `account/` and `mfa/` today.
- **Contract:** `POST /api-keys` takes `CreateApiKeyRequest {name}` (required, `maxLength: 100`) and declares
  **only 201** `ApiKeyCreateResult {keyUuid, plaintextKey, name, createdAt}` (`auth.yaml:362-380`, `:803-825`).
  The 403 is undeclared, consistent with Q12(b)'s *"document only success"* convention.
- **Primitives:** there is **no plain text field**. `app/ui` has `EmailField`, `PasswordField` and
  `TotpCodeField`. A key name needs one, so a `TextField` primitive is likely, and with it the primitives
  census.
- **Navigation:** as with T73's wizard, nothing links to `/app/api-keys` (`OQ-T73-1`).

## 3 · What already exists that T74 touches

| Exists | Owner | T74's relation |
|---|---|---|
| `'api-keys'` in the route set, pinned in several suites (`routesResolveUnderAppPrefixOnly:108`, `:271`; PWA denylist and SW suites) | T40, T24, PWA tasks | path unchanged; **element added** |
| Screen-count pins ("four elements now, three screens and one redirect", `routes.tsx:222-223`) | T41+ | **must move** to five elements / four screens |
| T28's production-wide enrollment-vocabulary scan with `PERMITTED_COPY` (`sasRefusal…test.tsx:223`) | T28, extended T66-T72 | **R24's copy names enrollment**, so each new key needs a row with a reason |
| T70's union judgement: *"T74 reads whether MFA is confirmed, from an API-key screen, and owns no endpoint here"* (`recoveryCodesRequireAcknowledgement.test.tsx:1160`) | T70 | stays true if T74 adds nothing to the MFA screen. Its wording (*"reads whether MFA is confirmed"*) overstates what is possible (§1) |
| The census of generated-client calls (`generatedClientCallsDoNotParseBodiesTheyNeverRead`) | T-api | a new `POST /api-keys` row |
| The L2 form/credential budget (`loginChallengeRunsInsideSasFlowAndResumesAtCallback`) | T-L2 | a new `<Form>`, no credential field |
| `POST /api-keys` already exercised as a transport fixture (`rateLimitedResponseShowsGenericCopyWithoutReplay:760`, `failedRenewal…:282`) | T43, T-RL | unchanged |

## 4 · T74 and T75 share one request

T75 (`tasks.md:144`) shows the `ck_live_` key exactly once with an acknowledgement. T74 owns the request
and its **rejection**. The **201 carries a live credential that is never retrievable again**
(`auth.yaml:375`). The precedent is T67's D11: T67 confirmed enrollment without reading
`recoveryCodes`, which T68 then displayed. Followed here, T74 alone would let a real merchant create a
key and lose it. That is acceptable only if T74 and T75 ship together. Phase 1/2 must decide this, not
assume it.

## 5 · Established patterns to follow

Drivers assert what they reached. Scans strip comments. Negatives are sentinel-probed. Fixtures carry only
measured shapes (the 403's `type` and title are read from source here, and **must be measured live in
Phase 4**). Copy lives in the catalogue; every new key updates T28's table. Commit tests before mutating.
One harness per task (38th copy).

## 6 · Known gaps and unknowns

| | |
|---|---|
| **The indistinguishable 403** | §1. The central question |
| **The 201 before T75** | §4 |
| **Failure arms** | 400 (blank or too-long name, by `@Valid` and `requireValidName`), 409 `invalid-state`, 401, network. R24 names only the MFA rejection. The others need defined, generic copy |
| **Live measurement** | Docker is down. The 403's exact body, the 400's type, and whether `@Valid`'s `maxLength` and the service's check agree must be measured in Phase 4 |
| **Spec drift** | `design.md:131` and R24 still call the type "PROPOSED/blocked on Q12"; Q12(c) closed it on the wrong path. `ApiKeyNotAuthorizedException`'s Javadoc is stale |
| **Carried** | Two spec defects (R11-R13 "Blocked on Q1"; `design.md:127-129`), `OQ-T73-1/2`, `FU-T43-2`, `FU-T71-1`, `OQ-T72-1/2` |
