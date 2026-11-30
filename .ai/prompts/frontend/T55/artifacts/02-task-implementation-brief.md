<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T55 — Task Implementation Brief

## Task

**T55 — Change password needs current.** A signed-in user changes their password, and the form requires the
current one first. Named test: `changePasswordRequiresCurrentPassword`. Cites **R16**.

## Purpose

**The first authenticated screen, and the first authenticated HTTP call the SPA has ever made.** The renewal
machinery has existed since tasks 5 and 6 with nothing to run in (OQ-T33-2); T55 is the first task whose
claim cannot be reached without it.

## Scope

**In** — the `/app/account` screen with a two-field form · the first production `SessionBoundary` · the call
through `createAuthApi` · the named suite · the count and route pins.

**Out** — R17's breach/policy copy (tasks 56/57) · `/app/account/sessions` and `/app/account/mfa` (separate
§4c paths; sessions' tasks are struck, MFA is blocked on Q1) · silent re-authentication itself (**a seam
`accessToken.ts` declares**, no task builds it).

## Business Rules

| | |
|---|---|
| **R16** | require the current password **and** a new password that meets policy — two halves that fail differently: the first is **structural**, the second is **the server's** (`ChangePasswordRequest` is two bare strings) |
| **R11** (backend) | the ordering T55 relies on, and **the reason a specific error is correct here** |

## Locked Decisions

**L14** (`/app/account` exactly as §4c spells it) · **L11** (focus, catalogue-only copy, live region, AA) ·
**L6** (`createAuthApi`, **not** the public client) · **L18/R21** (at most one renewal per tab — a design
constraint on *where* the boundary lives) · **L16/L3** (neither password to storage or any URL) ·
**L4 does NOT reach this screen.**

## Dependencies

`POST /accounts/me/password`, `operationId: changeOwnPassword`, body `{currentPassword, newPassword}`,
**`204` the only declared response** · `createAuthApi(boundary, rateLimit?)` · `createSessionBoundary(tokens,
onRenewalFailed, {timeoutMs})` · `accessToken` · `cleanReauth` · primitives `Screen`, `Heading`, `Form`,
`PasswordField`, `SubmitButton`, `Text`, `StatusRegion`.

### A working construction already exists — in tests

`api/rateLimitedResponseShowsGenericCopyWithoutReplay.test.tsx:138`:

```ts
return createAuthApi(createSessionBoundary(tokens, onRenewalFailed), notice);
```

**That file also already calls `POST /accounts/me/password`** (`:726`, `:1025`) with a
`{currentPassword, newPassword}` body. So the operation is typed, exercised, and proven to work through a
boundary. **T55's novelty is the production wiring, not the call.**

## Files to Create

| | |
|---|---|
| `features/account/AccountScreen.tsx` | the screen |
| `features/account/changePasswordRequiresCurrentPassword.test.tsx` | the named suite |
| *(possibly)* the boundary module | **OQ-T55-2** |

## Files to Modify — **measured, not enumerated from memory**

**`'account'` is ALREADY DECLARED** at `routes.tsx:112`, inside the authenticated list T40 nested under the
gate. **So this is T53's promote-and-attach pattern, not a new route** — which removes
`publicRouteSetIsExactlyTheDeclaredSet` from the expected list, because the **public** set does not change.

| | Why, and the number |
|---|---|
| `app/routes.tsx` | promote `'account'` → `ACCOUNT_PATH`; attach the element |
| `i18n/catalogue.ts` | a new flat `account` section |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | **`RENDER_SITES` 13 → 14**, **union 26 → 27**, and the **catalogue key-set** pin — the pin that caught T48, T49 and nearly the OQ-T54-4 amendment |
| `auth/unauthenticatedRoutesRedirectToSignIn.test.tsx` | the mirror at **`:969-970`**, `toMatch(/toHaveLength\(13\)/)` **twice** — and a gated-route row, since a new authenticated route must redirect |
| `features/account/registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx` | the mirror at **`:615-616`**, the same two lines |
| `app/homeRouteRendersLandingScreenAndManagesFocus.test.tsx` | the mirror at **`:355`**, `toMatch(/\.toBe\(26\)/)` — **and its comment says "12 + 13 = 25", already one task stale** |
| `app/routesResolveUnderAppPrefixOnly.test.tsx` | `SCREENS_ATTACHED_SO_FAR` gains `'account'`, **in route order** |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | a census row |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | **one** `<Form>` row — **not two.** T53's precedent: the scan reads source for the literal `type="password"`, which lives in `PasswordField.tsx` (already excused), not in a screen naming `<PasswordField>` |

**Nine modified + two created = eleven**, with a twelfth if the boundary gets its own module.

### What is NOT expected, each with its reason

| | |
|---|---|
| `publicRouteSetIsExactlyTheDeclaredSet.test.tsx` | the **public** set is unchanged; its "eleven authenticated" mentions are **comments** about the gate's shape (T40/T42), not numeric pins. **Flagged as the likeliest surprise** |
| `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | its count pin counts **`en.passwordReset`** only — a new `account` section does not touch it. *(This is the pin the OQ-T54-4 amendment missed, so it was checked rather than assumed)* |
| `pwa/*`, `api/apiRequestPolicy.ts` | their 13s count **backend prefixes** |

## Acceptance Criteria

**AC1** `/app/account` resolves under `/app` only and is **gated** · **AC2** both password fields present ·
**AC3** `POST /accounts/me/password` with both fields through **`createAuthApi`** · **AC4** it carries the
**bearer** · **AC5** an empty current password **does not send** · **AC6** a `204` reports success from the
catalogue · **AC7** a 400 `CURRENT_PASSWORD_MISMATCH` reports **that specific failure** · **AC8** neither
password reaches storage, the URL or the DOM as a value · **AC9** `parseAs: 'stream'` + census row ·
**AC10** one `<h1>`, managed focus, live region, primitives only · **AC11** **exactly one boundary per tab** ·
**AC12** suite, lint, types green, and **every new case fails before the screen exists**.

## Required Tests

The named suite, with: the gated-route case · both fields · the request shape · **the bearer** (the first
such assertion in production code's path) · the empty-current-password case · `204` · the mismatch case ·
storage/URL/DOM with **controls** · `parseAs` · focus and the live region · **and a case pinning that only
one boundary is constructed per tab.**

**Must not regress:** the three mirrors, the two route pins, T175's census, the credential scan, the timer
scan.

## Constraints

**Security** — neither password in storage, the URL, or the DOM; the bearer must reach the request and
nothing else. **Module boundaries** — generated client only; primitives only. **Error handling** — a
mismatch is **named**, not uniformed, and that is the inversion of the last eight tasks. **Null handling** —
`renew()` always rejects, so a 401 is final by construction today.

## Open Questions

**One is a gate.** **OQ-T55-1** — does T55 own the authenticated wiring? Nothing else does (measured across
all 175 tasks); **if the owner says no, T55 is blocked.** *Default: yes, the minimum the claim needs.* ·
**OQ-T55-2** where is the boundary constructed, given "one per tab"? · **OQ-T55-3** is `/app/account` a hub
or only this form? · **OQ-T55-4** does T55 show the server's message for a policy/breach rejection, or leave
every non-`204` to task 56? **Here the client *can* discriminate** — `CURRENT_PASSWORD_MISMATCH` and
`VALIDATION_ERROR` are different `type`s, which is **OQ-T53-5 on a second endpoint**.

**Carried:** OQ-T53-5 · FU-T52-1 · FU-T43-2 · OQ-T43-9 · FU-T49-1 · FU-T42-1 · **OQ-T33-2**.
