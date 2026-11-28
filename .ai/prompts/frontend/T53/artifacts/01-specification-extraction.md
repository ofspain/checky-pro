<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T53 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

---

## 1 · Business rules

| ID | |
|---|---|
| **R15** | On a reset-token submission the SPA calls `POST /accounts/password-reset`; on success it tells the user to **sign in again on this device**, and **SHALL NOT claim other devices are signed out**; on any failure it shows R4's uniform failure. |
| **R4** *(by R15's own last sentence)* | One uniform failure message, whatever the reason. **T54 owns proving it**; R15 makes it T53's obligation not to contradict it. |
| **R17** *(adjacent, bounding)* | A server policy/breach rejection is shown **as returned**, and the SPA performs **no client-side breach lookup**. Relevant because it tells us what the *server*, not the screen, decides about a new password. |
| **R1** *(explicitly NOT in scope)* | The 12–128 code-point check is scoped by its own words to **"the registration form"**. It does not reach this screen. |

### Why R15's negative clause is a factual claim, not a tone preference

R15 forbids the cross-device claim **because it would be false**: backend R14 revokes refresh-token families,
and for a `checky-spa` login **no family exists at all**. Phase 0 measured that D-032 — the decision to make
it true — is **recorded and not built** (`auth-decisions.md:386`; Spring Session is not a dependency of
`services/auth`). **So the prohibition is live, and a test for it is a test of a true statement, not of
wording.**

## 2 · Locked decisions that constrain this task

| ID | How it binds |
|---|---|
| **L14** | `/app/reset` is one of the **nine** verbatim public paths in §4c. `design.md:145-146` fixes the shape as **`/app/reset?token=<token>`** — the author's own note, identical to `/app/verify`. |
| **L4** | Copy, redirects, styling and **timing** identical across bad/expired/used tokens. `agents.md:44` bounds the timing clause to **the SPA's own rendering** — the same reading T52 used to make AC8 testable. |
| **L16** | sessionStorage may hold **only** the OIDC values and R29's mid-task input. **A reset token is on neither list**, so it may not be stored — and neither may the new password. |
| **L11** | WCAG AA, keyboard operation, **managed focus**, catalogue-only copy. |
| **L6** | The generated client only — no hand-written `fetch`. |
| **L3** | Access tokens in memory only. Mostly inert here: the screen is public and holds no token. |
| **L10 / §4c** | Nothing new is baked into the bundle. |

## 3 · Files

### To read / extend

| | |
|---|---|
| `app/routes.tsx` | `'reset'` is a **bare literal** at `:94`; promote it and attach an element |
| `features/account/VerifyScreen.tsx` | the token-from-query parent, and its documented guards |
| `features/account/PasswordResetRequestScreen.tsx` | the form parent (T52) |
| `i18n/catalogue.ts` | a new flat `passwordReset` section |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | a census row |
| **The mirror pins** | the render-site count and the union count — **four files**, per T52's measurement |
| `app/publicRouteSetIsExactlyTheDeclaredSet.test.tsx`, `app/routesResolveUnderAppPrefixOnly.test.tsx` | both pin the attached-element set; T52 proved the second is **not** exempt |

### New

`features/account/PasswordResetScreen.tsx` · `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx`

## 4 · Dependencies

| | |
|---|---|
| **Contract** | `POST /accounts/password-reset`, `security: []`, body `{ token, newPassword }` **both required, bare strings, no bounds**; **`204` is the only declared response** and carries no body |
| **Client** | `createPublicAuthApi()` from `src/api/client.ts` |
| **Primitives** | `Screen`, `Heading`, `Text`, `Form`, `PasswordField`, `SubmitButton`, `StatusRegion`, and possibly `TextLink` |
| **Router** | `useSearchParams` for the token |
| **Config keys** | none new |

## 5 · Acceptance criteria

| AC | | Traces |
|---|---|---|
| **AC1** | `/app/reset` resolves to the screen, under the `/app` basename only, and stays in the public route set | L14, §4c |
| **AC2** | The screen renders and submits **with no session**, and sends **no `Authorization` header even with session storage seeded** | `security: []` |
| **AC3** | Submitting sends **exactly one** `POST /accounts/password-reset` with body `{ token, newPassword }` — the token taken from the query — including under `StrictMode` | R15, AC-shape |
| **AC4** | On success the screen tells the user to **sign in again on this device** | **R15** |
| **AC5** | **The success state makes no cross-device claim** — no copy asserting other devices, sessions or browsers are signed out | **R15** (the negative clause) |
| **AC6** | The success copy comes from the **catalogue**, proven at **both ends**: every key through `t()`, and **no English literal in the source** | L11, T52's TR50 |
| **AC7** | **Neither the token nor the new password is written to any storage**, with a `Storage.prototype` spy and a control | **L16**, L3 |
| **AC8** | **Neither the token nor the new password appears in any URL** the router or the browser can see, each half with a control | L16, T52's TR51 |
| **AC9** | The token is **never rendered**, in any state | L4's instinct, VerifyScreen's precedent |
| **AC10** | The call uses `parseAs: 'stream'` and carries a row in T175's census | T175, R3-lesson |
| **AC11** | **No artificial delay** on the success path — the tree-wide timer scan holds it | L4 + `agents.md:44` |
| **AC12** | One `<h1>`, focus managed on the state change, in-flight state announced in the live region | L11 |
| **AC13** | Design-system primitives only; no bare elements | L11, T173 |
| **AC14** | Whole suite, `oxlint`, `tsc --noEmit` all green | house |
| **AC15** | Every new case **fails before the screen exists** | house |

## 6 · Tests required

**Named:** `passwordResetSuccessSaysSignInOnThisDeviceOnly` (`package.md` §8 → R15).

**Implied boundaries, beyond the named claim:**

| | |
|---|---|
| **The negative claim needs a vocabulary, not a string** | AC5 cannot be tested by asserting one sentence is absent. It needs a **forbidden-word list** — *other devices, everywhere, all sessions, signed out everywhere, other browsers* — asserted against the rendered text, and a **control** proving the list would catch a real violation |
| **Token handling** | arrival with no token; a token arriving **after** a tokenless arrival; exactly one request under `StrictMode`; the token absent from DOM, URL and storage |
| **The success path only** | the uniform-failure proof is **T54's**. T53 must not pre-empt it, but must not contradict it either |

## 7 · Open questions

| | |
|---|---|
| **OQ-T53-1** | **Does T53 build the screen, or only its success state?** The exact precedent is T48 → T49 (verify), where the **earlier** task built the screen and the later one made failure uniform. I will proceed on that precedent, but the task text does not say it. |
| **OQ-T53-2** | **Does the new password get any client-side length guidance?** R1 is scoped to *"the registration form"*; the contract gives `newPassword` **no bounds**; R17 puts policy rejection on the **server**, shown as returned. The conservative reading is **no guidance** — but `passwordLength.ts` and `PasswordField` both exist, so this is a real choice. |
| **OQ-T53-3** | **What does "sign in again on this device" offer?** Copy alone, or a `TextLink` to `/app/sign-in`? R15 says *tell*; the demo path argues for a link. |
| **OQ-T53-4** | **Does the success state replace the form in place?** §4c lists nine public paths with no reset-acknowledgement path, so L14's prose (*"and its acknowledgement"*) has no path to point at. T52 settled the identical question for the request screen by acknowledging **in place**. |
| **Carried** | OQ-T52-3 (nothing links to T52's screen — note that **T53 is the screen the email links to**, so it has a route in but no sibling link), FU-T52-1, FU-T43-2, OQ-T43-9. |

**None of these is a blocker**; each is a Phase 3 decision with a defensible default.

---

**Phase 1 complete. Next is Phase 2 — Task Implementation Brief.**
