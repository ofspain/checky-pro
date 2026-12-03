<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T67 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T67 — Confirm needs a live code |
| **Spec section** | Phase 1 — Auth & account: MFA (voluntary) |
| **Consumes** | — (entry phase) |
| **Produces** | `artifacts/00-repository-understanding.md` |

**Task statement (verbatim, `spec/frontend/tasks.md:133`):**
> 67. **Confirm needs a live code.** Confirmation succeeds only with a valid live code. Verifies
> `enrollmentConfirmRequiresLiveCode`. Cites R11.

No code written in this phase.

---

## 1 · Architecture summary

`frontend/` is a React 19 SPA, mounted under basename `/app`, built with Vite, routed by `react-router`
(memory router in tests, browser router in production), styled with Tailwind 4, tested with Vitest + jsdom.
pnpm workspace; the generated OpenAPI client lives at `libs/ts/api-client`. There is **no persistence layer,
no outbox and no events** in this service — the four headings the generic phase prompt asks about
(JPA/Flyway, outbox/idempotency, resource-server security, ArchUnit) belong to the Java services and have no
counterpart here. What stands in their place:

| Backend concept | This service's equivalent |
|---|---|
| Persistence | **Deliberately none.** The access token lives in a module-scope `let` in `auth/accessToken.ts`; nothing is written to `localStorage`, `sessionStorage`, IndexedDB or a cookie by app code (L3). |
| Resource-server security | `api/sessionBoundary.ts` — one renewal boundary per tab, attached as `openapi-fetch` middleware; it sets the bearer and reacts to a 401. |
| Error handling | `api/problemDetail.ts` — `classifyRejection` reads RFC 9457 `type`, not status. |
| Configuration | `app/routes.tsx` route constants; `i18n/catalogue.ts` is the single source of every user-facing word. |
| ArchUnit | Scan-style Vitest suites that read production source as text — `screensRenderThroughDesignSystemPrimitivesOnly`, the module-scope-mutable scan, the off-origin scan. |

Three layers, and the boundaries are enforced by types and by scans rather than by convention:

1. **`app/ui/`** — the design system. `index.ts`'s header states it is *"the only place in this bundle that
   renders an HTML element"*. No primitive accepts `className` or `style` (absent from the type, so a
   violation is a `tsc` error), none accepts the attribute that is its own contract, and none carries copy.
2. **`features/<area>/`** — screens. They compose primitives and call `t()`; they render no element.
3. **`api/`, `auth/`, `i18n/`** — transport, session, copy.

## 2 · Existing code this task touches

### Already exists

| Path | What it is, for T67 |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` (81 lines) | **T66's screen, and T67's host.** It POSTs `/accounts/me/mfa/totp` on mount, holds `status: 'submitting' \| 'ready' \| 'failure'` and `provisioningUri`, and renders the QR plus the URI when ready. T67 adds the *second* step to this flow: a code field and a confirm call. |
| `frontend/src/features/mfa/qr/encodeQr.ts` | T66's vendored encoder. **Untouched by T67.** |
| `frontend/src/app/ui/index.ts` | The primitive barrel. Exports `Form`, `SubmitButton`, `EmailField`, `PasswordField`, `StatusRegion`, `Text`, `Heading`, `Screen`, `QrSymbol`, … — **no field suitable for a 6-digit code** (see §5.1). |
| `frontend/src/api/client.ts` | `createAuthApi(boundary, rateLimit?)`, and `AUTH_PUBLIC_OPERATIONS` (5 entries, all `security: []`). |
| `frontend/src/api/sessionBoundary.ts` | The 401 handler. **The central finding of this phase lives here** — §5.2. |
| `frontend/src/api/problemDetail.ts` | `classifyRejection`, which knows exactly two problem types. |
| `frontend/src/auth/tabSession.ts` | `tabSessionBoundary(navigate)`, `resetTabSessionBoundary()`. |
| `frontend/src/auth/cleanReauth.ts` | `createRenewalFailureHandler` — clears the token, remembers the return target, sets the `session-ended` notice, navigates to sign-in. |
| `frontend/src/i18n/catalogue.ts:287-300` | The `mfa` group: `heading`, `manualEntryHint`, `provisioningUriLabel`, `qrAccessibleName`, `submitting`, `beginFailureMessage`. **Six keys, none of them about confirming.** |
| `frontend/src/app/routes.tsx:119,214` | `MFA_PATH = 'account/mfa'`, attached to `<MfaEnrollmentScreen />` inside `RequireSession`. T67 needs no new route. |
| `contracts/api/auth.yaml:225-244` | `POST /accounts/me/mfa/totp/confirm`, `operationId: confirmMfaTotpEnrollment`, body `TotpCodeRequest`, **one response: `200` with `RecoveryCodesResponse`**. |
| `contracts/api/auth.yaml:774-780` | `TotpCodeRequest` — `required: [code]`, `code: string, maxLength: 20`. **No `minLength`, no `pattern`.** |
| `frontend/src/features/account/ChangePasswordScreen.tsx` | The pattern to follow: a `Form`, a local guard before the request leaves, `status` and `rejection` held separately, focus on arrival and success but not on failure. |

### New in T67

- a confirm call to `POST /accounts/me/mfa/totp/confirm` from `MfaEnrollmentScreen` (or a sibling screen — Phase 2's choice);
- a code input primitive in `app/ui/` (§5.1);
- catalogue keys for the code label, the confirm button, and the confirm failure;
- `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` — the named suite.

**Not T67's:** the recovery codes themselves. The confirm response *carries* them
(`RecoveryCodesResponse`, 10 codes, "Returned exactly once"), but showing them exactly once is **T68**,
not persisting them is **T69**, and acknowledging them is **T70**. T67 owns the gate, not what is behind it.
AC-level scope exclusion will have to be explicit, because the happy path's response body is literally the
next three tasks' subject matter.

## 3 · Established patterns to follow

1. **The generated client, always.** `createAuthApi(tabSessionBoundary(navigate))`, then
   `.POST('/accounts/me/mfa/totp/confirm', { body: { code } })`. The path is a *schema* path the client
   resolves, never a template literal (L6).
2. **Copy comes only from the catalogue**, through `t()`, called by the screen. A primitive carrying a
   sentence fails the layer's rule; a literal sentence in a feature file fails the scan.
3. **`response.ok` first.** A reason is read only where the contract declares one. T56 amended `auth.yaml`
   to declare three error responses — and `grep -c "problem+json" contracts/api/auth.yaml` returns **3**,
   none of them on confirm.
4. **Local guard before the request leaves.** `ChangePasswordScreen.submit` refuses an empty
   `currentPassword` without a round trip; the same shape applies to an empty code.
5. **Managed focus (L11).** Focus moves to the heading on arrival and on success, and **not** on failure,
   so the visitor stays on the field they are about to correct.
6. **Scans are part of the suite, not a lint step.** Any new feature file is read as text by
   `screensRenderThroughDesignSystemPrimitivesOnly`, the no-off-origin scan and the no-persistence scan.
   T66 was failed by name by the first of those for putting an `<svg>` in `features/mfa/`.

## 4 · Testing conventions

- Vitest + jsdom, `@testing-library/react`. The suite filename **is** the verification name from
  `package.md` §8 — here `enrollmentConfirmRequiresLiveCode.test.tsx`.
- The transport is stubbed at `globalThis.fetch` (`installTypedTransport` / `installBrowserRequest` in
  T66's and T55's suites — the seventh copy of this helper, carried as **FU-T43-2**), and the real
  `appRoutes` are mounted at `${APP_BASENAME}/${path}` so routing and the session gate are exercised, not
  faked.
- `afterEach` does `clearAccessToken()` + `resetTabSessionBoundary()` + `vi.unstubAllGlobals()`. The second
  is not optional: the boundary is a module singleton and carries one test's in-flight renewal into the next.
- No Testcontainers, no fixed `Clock` (those are backend conventions). **There is no clock to fix here** —
  "live" is the server's judgement, never the client's (§5.3).
- Mutation testing is a separate phase: a Python harness applies one textual regression at a time over
  `REVERT_PATHS` (`frontend/src` only) and scores each row by *which named cases* it kills, not by whether
  it kills any.
- Baseline at the start of T67: **2382 passing across 51 files**; `tsc --noEmit` exit 0; `oxlint src` exit 0.

## 5 · Known gaps, unknowns and risks

### 5.1 There is no primitive that can hold a TOTP code — and `index.ts` predicted this task

`app/ui/` has `EmailField` and `PasswordField` and nothing else that takes typed input. A 6-digit code is
neither: it wants `inputMode="numeric"`, `autoComplete="one-time-code"` and no masking. The layer's rule
means the screen cannot render an `<input>` of its own, so **T67 must add a primitive**. `index.ts`'s own
header names this task: *"The first screen that needs one (MFA enrollment, R11-R13, is the likely first)
should install it with a real consumer, and should start by reading this paragraph."* That paragraph is
about the seven component kinds a headless library would be for (dialog, dropdown, popover, menu, tooltip,
tab set, table) and explicitly excludes a text field as the one item on the list a library is not needed
for — so the prediction points at a hand-written primitive, not at installing Radix. Phase 2 decides the
name and the props; Phase 0 records only that the gap is real and that the layer anticipated it.

### 5.2 **A wrong TOTP code returns 401, and a 401 makes the session boundary sign the user out**

This is the finding that matters, and it is a measured chain, not a worry:

1. `MfaExceptionHandler.onInvalidCode` (`services/auth/.../MfaExceptionHandler.java:59-65`) maps
   `InvalidTotpCodeException` to **`401 UNAUTHORIZED`** with type `MFA_INVALID_CODE`. Its own Javadoc says
   *"401 here means 'the second credential was rejected,' not 'not logged in'"*, and
   `MfaControllerIntegrationTest.confirmRejectsWrongCode` asserts exactly that for the confirm path.
2. `sessionBoundary.ts:115` ignores a response only when it is not a 401 **or the operation is public**.
   Confirm is neither: it carries a bearer, so it is absent from `AUTH_PUBLIC_OPERATIONS`.
3. So `:121` runs `await renew()`.
4. `accessToken.renew()` **always rejects** — `accessToken.ts:34` holds the fixed message
   *"Silent re-authentication is not built; this tab cannot renew its session."* (OQ-T33-2).
5. The rejection runs `onRenewalFailed` once, which is `createRenewalFailureHandler`: it calls
   `clearAccessToken()`, sets the sign-in notice to **`'session-ended'`**, and navigates to the sign-in
   screen (`cleanReauth.ts:68-89`).

**Therefore, as the tree stands, mistyping one digit of a TOTP code ends the tab's session and shows the
visitor a notice saying their session ended** — which is false, and is the precise opposite of
"confirmation succeeds only with a valid live code", a sentence that presupposes a wrong code leaves you on
the form able to try again.

Note also step 3's sibling: had renewal been built and succeeded, `:126-130` **re-sends the confirm request
once** with the new token. The user's wrong code would then be submitted **twice**. I checked for
attempt-throttling on the backend confirm path and found none (`grep` over `services/auth/.../mfa/*.java`
returns only unrelated matches), so today that is a duplicate request rather than a doubled lockout count —
but it is a doubling that no future rate limit would expect.

The existing mechanism does not cover this case. `AUTH_PUBLIC_OPERATIONS` means *"sent without a bearer,
and its 401 never renews"* — two properties bolted together. Confirm needs the second without the first.
Nothing in `frontend/src` expresses "authenticated operation whose 401 means something other than a dead
session": a grep for such a concept returns one comment in a rate-limit test and nothing else. **This is a
design decision for Phases 2–4, and it reaches outside `features/mfa/`** — into `api/client.ts` and
possibly `api/sessionBoundary.ts`. I am flagging it here rather than deciding it.

It also affects **T71 (disable) and T72 (regenerate)** identically: both send a TOTP code and both get the
same 401 from the same handler. T67 is simply the first to meet it.

### 5.3 "Live" is the server's word, and the client must not try to own it

R11 says *"require a live code to confirm"*. A TOTP code is live for a 30-second step with whatever skew
the server allows; the client holds no secret, so it **cannot** tell a live code from a stale one — and must
not try. `TotpGenerator` and the step window are the backend's, and the frontend's only instrument is "the
server said 200" versus "the server said not-200". Any client-side notion of liveness would be a second,
weaker authority. The practical consequence for the suite: the thing to measure is that **no 200 is treated
as anything but success and no non-200 is treated as success** — not that some particular code is accepted.

### 5.4 The contract declares no failure for confirm, so there is no typed reason to show

`auth.yaml:225-244` declares only the `200`. The backend sends a `ProblemDetail` with
`MFA_INVALID_CODE` on 401 and `VALIDATION_ERROR` on a blank code, but
`classifyRejection` (`api/problemDetail.ts:62-74`) knows exactly two types — `CURRENT_PASSWORD_MISMATCH`
and `VALIDATION_ERROR` — and `MFA_INVALID_CODE` is not among the three problem types the contract declares.
So either the confirm failure shows **one generic line** (T66's position, and the one that needs no contract
change), or `auth.yaml` is amended as T56 amended it. **T56's amendment was approved by the owner for T56
only**; this phase does not assume that permission extends. Logged, not decided.

Separately: because a blank code 400s server-side via framework validation
(`confirmRejectsBlankCodeWithValidationError`), a local guard on the empty field is a round trip saved, not
a behaviour invented — the same justification `ChangePasswordScreen` gives for its own guard.

### 5.5 R11 is still marked "Blocked on Q1", and `design.md` still says this endpoint does not exist

Carried from T66 and re-verified at the start of this phase — **not fixed, because `spec/` is never
modified**:

- `spec/frontend/requirements.md:34-36` — R11 ends *"Blocked on Q1."* while `Q1` is struck through as
  closed at `package.md:333`.
- `spec/frontend/design.md:127-129` — lists `accounts/me/mfa/totp/confirm` under *"Not present in
  `auth.yaml` (do NOT invent) … Blocked on Q1"*. **It is present, at `auth.yaml:225`.** A reader following
  `design.md` would conclude T67 cannot be built. This is the same stale block T66 logged; T67 is the second
  task it would misdirect, and it names T67's own endpoint directly.
- `spec/frontend/design.md:207` — the `(R11–R13; Q1)` annotation on the `mfa/` folder.

### 5.6 What I do not know

- **Whether the confirm step belongs in `MfaEnrollmentScreen` or in a second screen.** Both are defensible:
  one screen keeps the pending secret and the code field together with no state to carry; two screens match
  the "steps" language of L11's managed focus. Phase 2's call, not Phase 0's.
- **What the server does to a pending enrollment after a failed confirm** — whether the secret survives for
  a retry, or whether begin must be repeated. `MfaService` has a re-confirm guard at `:113` but I have not
  read enough of it to state the failed-confirm behaviour, and it decides whether the screen's retry path is
  "type again" or "start again". Phase 1 must settle it from the backend source, not from assumption.
- **Whether the owner will permit a second `auth.yaml` amendment** (§5.4).

---

**Phase 0 complete.** One artifact written. No code, no design, no requirement extraction — those are
Phases 1 and 2.
