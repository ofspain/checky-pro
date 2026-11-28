<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T54 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T54 — Reset failure is uniform (`passwordResetFailureUsesSameUniformMessage`) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## Open questions decided

### OQ-T54-1 — Does R4's action clause transfer?

**Decision:** **No.** The failure state offers **no action** (no link, no button).

**Rationale:**
- R4's wording is scoped to the *verification* request: its neutral action is "Resend verification email".
- A password-reset failure's natural action would be "Request a new reset link", which is a different affordance with different copy and a different target (`/app/reset/request`).
- The brief's default is no, and adding an action would expand scope, require a new catalogue key, and touch `screensRenderThroughDesignSystemPrimitivesOnly`.
- T53 already shipped the failure state without an action, so the path of least change is to keep it that way and prove uniformity around the text only.

A case will explicitly assert that the failure state has no action control, satisfying AC9.

### OQ-T54-2 — If yes, link to `/app/reset/request`?

**Decision:** Not applicable; OQ-T54-1 is **no**.

### OQ-T54-3 — Wire `createRateLimitNotice`?

**Decision:** **No.** T49 documented that R4's uniformity currently holds for 429 partly by accident because `RateLimitNotice` has no production consumer. T54 will include `429` in the status loop, so if a future task wires the notice, this suite will fail.

### OQ-T53-5 — Contract gap on `INVALID_TOKEN` vs `VALIDATION_ERROR`

**Decision:** Out of T54 scope. Task 56 must decide whether a client may read an undeclared `type`. T54 does not read the response body.

---

## What T54 builds

T54 is a **test-only task**. It does not create or modify any production file (given OQ-T54-1 = no).

It does two things:
1. Create the named test suite `passwordResetFailureUsesSameUniformMessage.test.tsx`.
2. Retarget T53's duplicated uniformity/reason case into this suite (AC8).

---

## Files to create

| Path | Purpose |
|---|---|
| `frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx` | The named test suite |

## Files to modify

| Path | Change |
|---|---|
| `frontend/src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | Remove the duplicated case at lines 514-522 ("shows the uniform failure when the server rejects, and names no reason") and retarget it to the new T54 suite |

## Files NOT to modify

- `frontend/src/features/account/PasswordResetScreen.tsx` — no action added, so no change.
- `frontend/src/i18n/catalogue.ts` — no new key.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` — no new catalogue key, no new render site.
- `frontend/src/app/routes.tsx` — no new route.
- `frontend/src/app/publicRouteSetIsExactlyTheDeclaredSet.test.tsx`, `routesResolveUnderAppPrefixOnly.test.tsx`, `unauthenticatedRoutesRedirectToSignIn.test.tsx`, `homeRouteRendersLandingScreenAndManagesFocus.test.tsx`, `registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx` — no count changes (no new file/screen/key).
- `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` — no new credential shape.
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` — no new client call.
- `src/app/ui/**`, `spec/`, `contracts/`, `libs/`.

---

## Test design

The suite is modelled on `verifyFailureShowsOneUniformMessage.test.tsx` (T49), with the differences that:
- the screen submits a form on click, so failure arms must type a password and press submit;
- the failure state has no action link (OQ-T54-1 = no);
- the path is `/app/reset` and the token key is `token`.

### Helpers

Adapted from T53 and T49:
- `installBrowserRequest()`
- `installTransport(status, body?)` — records the request and returns the given status/body
- `installTransportFailure()` — rejected promise
- `installNeverAnswering()` — for in-flight assertions (used only if needed)
- `arrive(path, { strict? })`
- `type(input, value)` via `HTMLInputElement.prototype.value` setter
- `teardownCurrent()` for re-mounting between comparisons

### FAILURE_TEXT

```ts
const FAILURE_TEXT = `${en.passwordReset.heading}${en.passwordReset.failureMessage}`;
```

No action is included, matching the OQ-T54-1 decision.

### Test sections

#### 1. AC1/AC15 — the failure appears for every origin

- Server rejects token (`400`): submit form, failure renders.
- Tokenless arrival: no request, failure renders immediately.
- Empty token (`?token=`): no request, failure renders immediately.
- Dropped connection: submit form, promise rejects, failure renders.

#### 2. AC2/AC13 — uniformity across the status loop

For each status in `[400, 401, 403, 404, 409, 410, 429, 500, 503]`:
- Submit the form.
- Assert `container.textContent === FAILURE_TEXT`.

The loop includes 429 deliberately: if a future task wires `RateLimitNotice`, this case fails.

Also:
- Server sends a detailed ProblemDocument (`type`, `title`, `detail`, timestamp, address); DOM is still `FAILURE_TEXT` and none of the server's words appear.
- Byte-identical comparison across origins: same `innerHTML`, same focus target, same region text.

#### 3. AC3 — the failure names no reason

Forbidden-word vocabulary with a control, following T52/T53:

```ts
const REASON_WORDS = [
  'expired', 'already used', 'not found', 'no account', 'too short', 'breached',
  'invalid password', 'wrong token', 'used token',
];
```

- Assert none appear in the rendered failure text (lower-cased).
- Control: each word catches a real violation sentence.
- Guard: no forbidden word is part of `en.passwordReset.failureMessage` itself (needle-in-haystack check).

#### 4. AC4/AC5 — the failure has no action (OQ-T54-1)

- Failure state contains no `<a>` and no `<button>`.
- Same across all origins.
- Success state contains no failure copy (reused from T53, but can be asserted here too for isolation).

#### 5. AC5 — catalogue provenance at both ends

Same pattern as T52/T53:
- Every `passwordReset` key used by the failure state is looked up via `t('passwordReset.<key>')`.
- No catalogue sentence appears as a literal in `PasswordResetScreen.tsx`.

#### 6. AC6 — token never rendered

- Token absent from DOM/text/HTML in failure state (and form state, and success state if covered).

#### 7. AC7 — no artificial delay

Inherited from the tree-wide timer scan; no new test needed.

#### 8. AC8 — retarget T53's duplicated case

Remove from T53:
```ts
it('shows the uniform failure when the server rejects, and names no reason (R4)', ...)
```

Move its content into T54's status-loop/vocabulary sections.

---

## Acceptance criteria mapping

| AC | How held |
|---|---|
| AC1 | Every status in the loop renders the failure copy. |
| AC2 | 429 is in the status loop. |
| AC3 | Forbidden-word vocabulary with control; no reason words rendered. |
| AC4 | Three origins (tokenless, non-`ok`, rejected promise) render byte-identical markup, focus target, and region text over a guarded baseline. |
| AC5 | Catalogue provenance at both ends; no English literal in source. |
| AC6 | Token never rendered. |
| AC7 | Timer scan inherited; no artificial delay. |
| AC8 | T53's duplicated case retargeted to this suite. |
| AC9 | OQ-T54-1 resolved explicitly: case asserts failure state has no action. |
| AC10 | Whole suite, `oxlint`, `tsc --noEmit` green. |
| AC11 | Every new case fails before its claim is true. |

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Removing T53's case weakens T53 | T53 keeps its tokenless-arrival case; T54 owns the full uniformity proof. |
| Status loop misses a leak | Compare full `innerHTML`, focus, and region text, not just text content. |
| 429 accidentally renders something else | Include 429 in the loop; future `RateLimitNotice` wiring will fail the suite. |
| Need to touch production files | Default OQ-T54-1 = no keeps this test-only. |

---

## Design complete

Next: Phase 4 — owner gate. The new named suite and the retargeting are ready for ratification before implementation begins.
