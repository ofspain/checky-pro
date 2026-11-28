<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T53 — Task Implementation Brief

## Task

**T53 — Reset success is same-device.** Build the password-reset confirmation screen at `/app/reset` and
prove its success state tells the visitor to sign in again **on this device**, claiming nothing about others.
Named test: `passwordResetSuccessSaysSignInOnThisDeviceOnly`. Cites **R15**.

## Purpose

A visitor who followed a reset email sets a new password here. The success message must be **true**: the
backend revokes refresh-token families only, and a `checky-spa` login has no family at all, so a cross-device
sign-out claim would be a lie. `auth-decisions.md:386` (D-032) records the decision to make it true as
**decided and not built** — measured in Phase 0, with Spring Session absent from `services/auth`.

## Scope

**In** — the screen; its route constant and element; the success state and its copy; the single public POST;
the token read from `?token=`; catalogue keys; the named suite; every inherited pin the change trips.

**Out** — the **uniform failure** proof (T54, R15 + R4); any cross-device sign-out behaviour (D-032, unbuilt);
client-side password policy (OQ-T53-2); a link to this screen from anywhere else; change-password (R16);
breach copy (R17).

## Business Rules

| | |
|---|---|
| **R15** | Call `POST /accounts/password-reset`; on success say **sign in again on this device**; **never** claim other devices are signed out; on failure show R4's uniform failure. |
| **R4** | One uniform failure whatever the reason — **T54 proves it**; T53 must not contradict it. |
| **R17** | Server policy/breach rejections are shown **as returned**; no client-side breach lookup. |
| **R1** | Scoped by its own words to *"the registration form"* — **does not reach this screen**. |

## Locked Decisions

**L14** (`/app/reset` is one of §4c's nine public paths; `design.md:145-146` fixes `?token=<token>`) ·
**L4** (uniform copy/styling/**timing**; `agents.md:44` bounds timing to the SPA's own rendering) ·
**L16** (sessionStorage carve-out excludes **both** the reset token and the new password) ·
**L11** (WCAG AA, managed focus, catalogue-only copy) · **L6** (generated client only) · **L3** · **L10**.

## Dependencies

`createPublicAuthApi()` · `POST /accounts/password-reset` (`security: []`, body `{token, newPassword}` both
required bare strings, **`204` the only declared response**, no body) · primitives `Screen`, `Heading`,
`Text`, `Form`, `PasswordField`, `SubmitButton`, `StatusRegion` (+ `TextLink` if OQ-T53-3 says so) ·
`useSearchParams`.

## Inputs

The `token` query parameter; the new password typed by the visitor. **No session, no bearer.**

## Outputs

One `POST /accounts/password-reset`. A success state telling the visitor to sign in again **on this device**.

## State Changes

**None persisted.** React state only. **Nothing is written to any storage** (L16).

## Files to Create

| | |
|---|---|
| `frontend/src/features/account/PasswordResetScreen.tsx` | the screen |
| `frontend/src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | the named suite |

## Files to Modify

**Ten — and this list was measured, not predicted.** T52's freeze named six and the truth was ten, because
enumerating each file's pins *by case title* cannot see a number **copied** into a file that names no list.
So the counts were grepped: the render-site count (`12`) and the union (`25`).

| | |
|---|---|
| `app/routes.tsx` | promote `'reset'` to `PASSWORD_RESET_PATH`; attach the element |
| `i18n/catalogue.ts` | a flat `passwordReset` section |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | **owner** — `RENDER_SITES`, `12→13`, union `25→26`, catalogue key-set |
| `auth/unauthenticatedRoutesRedirectToSignIn.test.tsx` | **mirrors both** counts as source text |
| `features/account/registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx` | **mirrors both** counts |
| `app/homeRouteRendersLandingScreenAndManagesFocus.test.tsx` | mirrors the union |
| `app/publicRouteSetIsExactlyTheDeclaredSet.test.tsx` | the attached-element set — **and its `describe` and `it` titles enumerate the screens** |
| `app/routesResolveUnderAppPrefixOnly.test.tsx` | `SCREENS_ATTACHED_SO_FAR`. **T52's brief wrongly exempted this file**; it is in scope |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | a census row — non-reader, `streams: true` |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | `PERMITTED_CREDENTIAL_HITS` — **expect two rows, not one** (a `<Form>` *and* a `<PasswordField>`), plus the table-length pin. The table is count-exact and flags stale rows |

## Files NOT to Modify

Each exemption below was **measured**, because T52's was not:

| | |
|---|---|
| `src/pwa/serviceWorkerNeverCachesApiResponses.test.ts` | its `toHaveLength(12)` is a **coincidence** — it counts `design.md`'s **edge path map**, and `agents.md:88`'s never-cached list is identity/API paths (`/oauth2/`, `/accounts`, `/api/`), **not** SPA routes under `/app` |
| `src/auth/signInStartsAuthorizationCodeFlowWithPkceAndRendersNoPasswordField.test.tsx` | despite its name, its scan is **scoped to the sign-in screen's own rendering**, not tree-wide |
| `VerifyScreen.tsx`, `PasswordResetRequestScreen.tsx` and their suites | siblings — their patterns are read, not edited |
| `src/app/ui/**` | primitives complete |
| `spec/`, `contracts/`, `libs/` | — |

## Acceptance Criteria

**AC1** route resolves under `/app` only, stays in the public set (L14) · **AC2** renders and submits with no
session; **no `Authorization` even with storage seeded** · **AC3** exactly one POST with `{token,
newPassword}`, token from the query, including under `StrictMode` · **AC4** success says **sign in again on
this device** (R15) · **AC5** **no cross-device claim**, held by a forbidden-word **vocabulary** with a
control (R15) · **AC6** copy from the catalogue, proven at **both ends** — every key through `t()`, **no
English literal in source** · **AC7** **neither token nor password** reaches any storage, `Storage.prototype`
spy + control (L16) · **AC8** neither reaches any URL, router and window halves **each with a control** ·
**AC9** the token is never rendered in any state · **AC10** `parseAs: 'stream'` + census row · **AC11** no
artificial delay; the timer scan holds it (L4 + `agents.md:44`) · **AC12** one `<h1>`, managed focus,
live-region announcement (L11) · **AC13** primitives only · **AC14** suite, `oxlint`, `tsc` green ·
**AC15** every new case fails before the screen exists.

## Required Tests

**Named:** `passwordResetSuccessSaysSignInOnThisDeviceOnly`.

| | |
|---|---|
| **AC5 needs a vocabulary, not a sentence** | a forbidden-word list — *other devices, everywhere, all sessions, other browsers, signed out everywhere* — against the rendered text, **plus a control proving the list catches a real violation**. A bare "the sentence is absent" assertion is the shape T42's vacuous storage claim had |
| **Token handling** | tokenless arrival; a token arriving **after** a tokenless one; one request under `StrictMode`; absent from DOM, URL and both storages |
| **Provenance** | both ends (T52's TR50: a hardcoded fallback beside a correct lookup kills exactly one case) |
| **Must not regress** | the four count-mirroring files, both route-set pins, the credential table, the timer scan, T175's census |

## Constraints

**Security** — public endpoint, `security: []`, so no bearer must be attached; the token and the new password
are **credentials in transit**: not in storage (L16), not in any URL, not in the DOM, not in a log.
**Performance** — no artificial delay (L4). **Module boundaries** — generated client only (L6); primitives
only (L11/T173). **Null handling** — an absent or empty `?token=` must not produce a request; the guard must
not latch so hard that a later `params` change carrying a real token does nothing (VerifyScreen's documented
mistake).

## Open Questions

**No blockers.** Four decisions for Phase 3, each with a defensible default: **OQ-T53-1** does T53 build the
screen or only its success state (T48→T49 precedent says build it) · **OQ-T53-2** any client-side password
guidance (default **no** — R1 is registration-scoped, the contract is unbounded, R17 puts policy on the
server) · **OQ-T53-3** does the success state link to `/app/sign-in` · **OQ-T53-4** success in place (T52's
answer for the request screen).

**Carried:** OQ-T52-3 — note **T53 is the screen the reset email links to**, so it has a way in that T52's
screen still lacks · FU-T52-1 · FU-T43-2 · OQ-T43-9.
