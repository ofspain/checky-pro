<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T54 — Task Implementation Brief

## Task

**T54 — Reset failure is uniform.** Prove that a reset with a bad, expired, used or deleted-account token
shows one uniform failure. Named test: `passwordResetFailureUsesSameUniformMessage`. Cites **R15, R4**.

## Purpose

T53 built the screen and a failure state; **this task makes the uniformity measurable.** The server already
enforces it — `AccountService.resetPassword` throws **one** `VerificationTokenRejectedException` for all four
reasons, and `AccountExceptionHandler:46-52` maps it to a fixed 400 with no `detail`, its comment stating it
*"never distinguishes 'not found' from 'expired' from 'already used' from 'wrong account state'."* **The
client half is the only half that can break it.**

## Scope

**In** — the named suite: a documented status loop, byte-identical comparison across all three failure
**origins**, a reason-word vocabulary with a control, catalogue provenance, the token never rendered;
retargeting T53's now-duplicated case; and **resolving OQ-T54-1 explicitly**.

**Out** — R17's breach copy (task 56; **disjoint by the backend's ordering**, not merely deferred) · wiring
`createRateLimitNotice` (OQ-T54-3) · any new route · the success path.

## Business Rules

| | |
|---|---|
| **R15** | any failure of `POST /accounts/password-reset` shows **the uniform failure of R4** |
| **R4** | one uniform failure message **with a neutral resend action** — scoped by its own words to the *verification* request, imported here by R15 |
| **R17** | server policy/breach messages shown as returned — **cannot co-occur** with a token rejection, since the token checks run first |

## Locked Decisions

**L4** (uniform copy/styling/**timing**; `agents.md:44` bounds timing to the SPA's own rendering) · **L11**
(managed focus, catalogue-only copy, and any action keyboard-reachable with an accessible name) · **L14** (no
new route) · **L16 / L3** (the token is still not storable) · **L6**.

## Dependencies

`POST /accounts/password-reset` (`security: []`, **`204` the only declared response**) ·
`createPublicAuthApi()`, whose **optional `rateLimit` parameter is the 429 seam** · `Screen`, `Heading`,
`Text` — plus `TextLink` **only** if OQ-T54-1 says yes.

## Inputs

A `token` query parameter that the server rejects, or no token at all, or a transport that never answers.

## Outputs

One uniform failure state, identical whatever the origin.

## State Changes

**None.**

## Files to Create

`frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx`

## Files to Modify

**The count depends on OQ-T54-1, and both branches are measured rather than predicted.**

| | No action (default) | Action added |
|---|---|---|
| `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` — **retarget** the duplicated case | ✓ | ✓ |
| `features/account/PasswordResetScreen.tsx` — the `TextLink` | — | ✓ |
| `i18n/catalogue.ts` — one new key | — | ✓ |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` — **the catalogue key-set pin, and that pin only** | — | ✓ |
| **Total, with the new suite** | **2** | **5** |

### Why only *one* pin in that file — and the history that makes it worth saying

**Phase 1 said "the full T53 pin set returns." That was wrong, and the file itself already explains why:**

> *"TASK 49 — R4's uniform failure. **THIS PIN CAUGHT THE SAME MISTAKE TWICE, ONE TASK APART.** … task 49's
> FROZEN brief then listed this whole file under "Files NOT to Modify", on a measurement that was right about
> the render-site pins — `RENDER_SITES` is a list of files and `VerifyScreen.tsx` was already on it — and
> blind to this one, sitting in the same file. **Knowing a file holds four pins is not knowing which one your
> change trips (D-T49-3).**"*

`RENDER_SITES` and `PRIMITIVE_FILES` are **lists of files**, and their union is what the `26` counts.
`PasswordResetScreen.tsx` is **already on** `RENDER_SITES`, so adding a `TextLink` to it changes **neither
count**. The one pin that *does* fire is the **catalogue key-set** — the same pin that caught T48 and T49.

**T54 is the third task in this family to face it.** The two before it both got it wrong in their frozen
briefs.

## Files NOT to Modify

Each measured, not assumed:

| | |
|---|---|
| **The four count-mirroring files** | `RENDER_SITES` and `PRIMITIVE_FILES` list **files**; this task adds none |
| `src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | a `TextLink` is not a credential shape; the `<Form>` row already exists |
| `src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | no new client call |
| `app/routes.tsx`, `publicRouteSetIsExactlyTheDeclaredSet`, `routesResolveUnderAppPrefixOnly` | no new route or element |
| `verifyFailureShowsOneUniformMessage.test.tsx` | T49's — **read** for its shape |
| `src/app/ui/**`, `spec/`, `contracts/`, `libs/` | — |

## Acceptance Criteria

**AC1** every status in the loop renders the same failure copy · **AC2** **429 is in the loop** with its
documented reason, because `RateLimitNotice` is unwired by luck not design · **AC3** the failure **names no
reason**, held by a vocabulary **with a control** · **AC4** all three origins — tokenless, non-`ok`, rejected
promise — render **byte-identical** markup and the same focus target, over a **guarded** baseline · **AC5**
copy from the catalogue, both ends · **AC6** the token never rendered · **AC7** no artificial delay on any
failure path · **AC8** T53's duplicated case **retargeted**, not kept or deleted · **AC9** **OQ-T54-1
resolved explicitly, and held by a case either way** · **AC10** suite, `oxlint`, `tsc` green · **AC11** every
new case fails before its claim is true.

## Required Tests

| | |
|---|---|
| **The status loop** | T49's nine — `400, 401, 403, 404, 409, 410, 429, 500, 503` — **each with the reason it is in the list**, not a bare number |
| **Across origins** | markup, focus target and region text, over a guarded baseline, because **a uniformly broken screen also renders identically** |
| **The reason vocabulary** | *expired, already used, not found, no account, too short, breached* — **plus a control**, and a guard that no needle is part of the screen's own copy (T52's needle-in-the-haystack mistake, made twice in one sitting) |
| **Must not regress** | T53's suite after retargeting, the timer scan, T175's census, both route-set pins |

## Constraints

**Security** — the token stays out of the DOM, storage and every URL; the failure must leak no reason.
**Performance** — no artificial delay (L4, bounded to the SPA's own rendering). **Module boundaries** —
generated client only; primitives only. **Null handling** — a tokenless arrival is a failure **origin**, not
an error state to be handled separately.

## Open Questions

**No blockers.** Four for Phase 3: **OQ-T54-1** does R4's *action* clause transfer (default **no**, matching
T53) · **OQ-T54-2** if yes, is it a link to `/app/reset/request`, and does that silently close **OQ-T52-3**
· **OQ-T54-3** wire `createRateLimitNotice`? (default **no** — T49 documented the accident and pinned it) ·
**OQ-T53-5** restated as a **contract gap**: the server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR`
and orders them so they cannot co-occur, yet declares neither — **task 56 must decide whether a client may
read an undeclared `type`**.

**Carried:** OQ-T52-3 · FU-T52-1 · FU-T43-2 (fifth copy) · OQ-T43-9 · FU-T49-1.
