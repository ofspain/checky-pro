<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T67 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |

## Task

T67 — **Confirm needs a live code.** `spec/frontend/tasks.md:133`: *"Confirmation succeeds only with a valid
live code. Verifies `enrollmentConfirmRequiresLiveCode`. Cites R11."*

## Purpose

Close R11's second clause. T66 shows the provisioning URI and QR; T67 takes the code the authenticator
produces, sends it to `POST /accounts/me/mfa/totp/confirm`, and treats only a `200` as confirmation. The
enrollment T66 created is **pending** until this step succeeds, and `RoleService.assignRole` refuses
MERCHANT or ADMIN without a *confirmed* one (409, `design.md:27-37`), so until T67 lands no account in this
system can ever be promoted.

## Scope

**In**

- a code input on the enrollment screen, submitted to the confirm operation through the generated client;
- a success state that is observable without showing anything the response's body carries;
- a failure state that keeps the visitor signed in, on the form, able to retry;
- the minimum change needed so a `401` from this operation does **not** end the tab's session (see
  *Constraints · module boundaries*);
- a code-input primitive in `app/ui/`, because the layer forbids a screen rendering an element;
- the named suite.

**Out**

- displaying, acknowledging, counting or storing the **10 recovery codes** the `200` carries — T68, T69, T70;
- disabling MFA (T71) and regenerating codes (T72) — no password field, no call to `.../recovery-codes`;
- any client-side judgement of whether a code is *live* — the server holds the secret and the clock;
- any new route (`L14`), any contract amendment (`OQ-T67-3`), any change to `qr/encodeQr.ts` or `QrSymbol`.

## Business rules

| ID | Line |
|---|---|
| **R11** | Voluntary TOTP enrollment **requires a live code to confirm** before anything further happens. `requirements.md:34-36`. |
| R29 | Only *non-sensitive* form input may be kept in `sessionStorage`; a TOTP code is a credential and is not covered. `requirements.md:101-103`. |
| R30 | Identity-error uniformity governs unauthenticated and low-trust surfaces; this caller holds the account's own bearer, so it does not bind here. `requirements.md:104-105`. |

## Locked decisions

| ID | Where |
|---|---|
| **L6** — generated client only; the confirm path is a schema path, never a template literal | `design.md:38-39` |
| **L5** — this wizard is also the privileged-bootstrap path | `design.md:27-37` |
| **L9** — single origin | `design.md:44-45` |
| **L11** — keyboard, WCAG AA, **managed focus across MFA steps**, live regions, catalogue-only strings | `design.md:47-48` |
| **L3** — tokens in memory only | `design.md:13-20` |
| **L16** — the whole `sessionStorage` carve-out is PKCE/resume state plus non-sensitive R29 input | `design.md:58-60` |
| **L14** — the route set is fixed; `account/mfa` already exists and is session-gated | `design.md:53-56` |
| **`agents.md:58`** — recovery codes are shown exactly once | `spec/frontend/agents.md:58` |
| **`agents.md:64-65`** — **the client boundary owns single-flight 401 renewal; screens do not reimplement it** | `spec/frontend/agents.md:64` |
| **`agents.md:66-67`** — RFC 9457; map problem *types* to copy, never show internal detail | `spec/frontend/agents.md:66` |
| **`agents.md:97`** — every user-facing string is in the catalogue | `spec/frontend/agents.md:97` |

## Dependencies

- **Contract** — `contracts/api/auth.yaml:225-244`, `operationId: confirmMfaTotpEnrollment`,
  `security: [bearerAuth]`, body `TotpCodeRequest` (`:774-780`: `required: [code]`, `code: string,
  maxLength: 20`, **no `minLength`, no `pattern`**), one declared response: `200` →
  `RecoveryCodesResponse` (`:793-800`).
- **Server reality** — five statuses, one declared: `200`; `400` blank code (`VALIDATION_ERROR`); `401`
  wrong or stale code (`MFA_INVALID_CODE`); `404` no pending enrollment (`MFA_NOT_ENROLLED`); `409` already
  confirmed (`MFA_ALREADY_ENROLLED`). `grep -c "problem+json" contracts/api/auth.yaml` → 3, none on this
  path, so the generated client exposes **no typed `error`** here and `api/problemDetail.ts` has no type to
  recognise.
- **`MfaService.confirm`'s Javadoc** (`services/auth/.../MfaService.java:105-107`): *"A wrong code records
  `mfa.failed` (R29) and mutates nothing."* The pending enrollment, secret, URI and QR all survive a
  failure, so the retry is *type it again*. A second success is `409` via an atomic conditional update, so
  no double-submit can mint two sets of codes.
- **Code** — `createAuthApi` (`api/client.ts:33`), `tabSessionBoundary` (`auth/tabSession.ts:35`), the
  `app/ui` barrel, `useTranslation`, `i18n/catalogue.ts`'s `mfa` group (`:287-300`, six keys, none about
  confirming).
- **Config keys** — none.

## Inputs

The code the visitor types. One field, free text as far as the contract is concerned.

## Outputs

One `POST /accounts/me/mfa/totp/confirm` with `Authorization: Bearer <tab token>` and body `{ code }`;
and on screen, a confirmed state or a single catalogue failure line.

## State changes

**Server:** the pending enrollment becomes confirmed and 10 recovery codes are persisted (hashed). **Client:**
component state only. **Nothing is written to `localStorage`, `sessionStorage`, IndexedDB, a cookie or the
clipboard** — not the code, and not the recovery codes the response carries.

## Files to create

| Path | What |
|---|---|
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | The named suite. The filename **is** the verification name (`package.md:193`). |
| a code-input primitive under `frontend/src/app/ui/` | The layer's rule: `app/ui/index.ts` is *"the only place in this bundle that renders an HTML element"*, and that header names MFA enrollment as the screen that should install the next field. Exported from `index.ts`. |

## Files to modify

| Path | Change, and why it is the minimum |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | The confirm step goes **here, not in a second screen** (resolves OQ-T67-2). L14 forbids a new route without an ADR; and because a failed confirm mutates nothing server-side, the URI and QR must stay on screen for the retry — a second screen would have to carry them or re-fetch them, inventing state the backend does not need. |
| `frontend/src/i18n/catalogue.ts` | New `mfa.*` keys for the field label, the submit action, the in-flight line and the one failure line. |
| `frontend/src/api/client.ts` | Declare that this operation's `401` is final. See *Constraints · module boundaries*. |
| `frontend/src/api/sessionBoundary.ts` | Honour that declaration, **if and only if** it cannot be honoured from `client.ts` alone. |
| `frontend/src/app/ui/index.ts` | Export the new primitive. |

## Files NOT to modify

`spec/**` (never) · `contracts/api/auth.yaml` (OQ-T67-3) · `frontend/src/features/mfa/qr/encodeQr.ts` ·
`frontend/src/app/ui/QrSymbol.tsx` · `frontend/src/app/routes.tsx` ·
`frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` (T66's, closed) ·
`frontend/src/auth/cleanReauth.ts` and `auth/accessToken.ts` (the renewal failure path is correct; it is
being *reached* wrongly) · `api/problemDetail.ts` (no type to add while the contract declares none).

## Acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | A valid code reaches the confirm operation through the generated client, with the tab's bearer and body `{ code }`; the `200` is treated as success. (R11, L6) |
| **AC2** | **No non-`200` is treated as success** — enumerated over `400`, `401`, `404`, `409` and a transport rejection. (R11) |
| **AC3** | **A rejected code leaves the visitor signed in and on the form.** The `401` does not clear the access token, does not set the `session-ended` notice, does not navigate away, and the request is sent **exactly once**. (R11, `agents.md:64`) |
| **AC4** | A failure shows **one catalogue line** — no server `detail`, no `type`, no status, no stack trace. (`agents.md:66`) |
| **AC5** | An empty or whitespace-only code is refused locally and **no request leaves** — which also spares the account an `mfa.failed` audit row for a user who typed nothing. (R11) |
| **AC6** | The code is stored nowhere — enumerated over `localStorage.setItem`, `sessionStorage.setItem`, `indexedDB`, `document.cookie`, `navigator.clipboard.writeText`. (L3, L16, R29) |
| **AC7** | No second origin: exactly one same-origin request, no `img`/`iframe`/`script`/`link` added. (L9) |
| **AC8** | The field is keyboard-operable, labelled from the catalogue, and focus is managed across the step. (L11) |
| **AC9** | Set equality between the `mfa.*` keys the screen uses and those `en.mfa` declares; no literal sentence in production source. (L11, `agents.md:97`) |
| **AC10** | The field renders through the design-system primitive; `features/mfa/` renders no element. |
| **AC11** | **None of the 10 recovery codes in the `200` body reaches the screen or any storage.** T68, T69 and T70 own them, cited by verification name and asserted still present in `tasks.md`. (`agents.md:58`) |
| **AC12** | Nothing owned by T68, T69, T70, T71 or T72 is claimed: no password field, no call to `/accounts/me/mfa/recovery-codes`. |

## Required tests

Named suite: `enrollmentConfirmRequiresLiveCode`. Sixteen cases, carried from Phase 1 §6:

1. valid code → one `POST` to the contract path, bearer present, body `{ code }`, success reached · AC1
2. `400`, `401`, `404`, `409` → failure, never success (four cases) · AC2
3. transport rejection → failure · AC2
4. after `401`: token still held, no `session-ended` notice, still on the MFA route · **AC3**
5. after `401`: the confirm request was sent **exactly once** · **AC3**
6. after a failure: the field is still mounted, and a second submit succeeds on a `200` · AC3
7. the failure line equals the catalogue value exactly, and no `detail`/`type`/status substring is rendered · AC4
8. empty code → zero `fetch` calls · AC5
9. whitespace-only code → zero `fetch` calls · AC5
10. storage enumeration (spies on `Storage.prototype`, cookies) plus a source scan · AC6
11. element enumeration, exactly one same-origin request, off-origin source scan · AC7
12. keyboard operation, label from `t()`, focus where L11 requires · AC8
13. `mfa.*` key-set equality; no literal sentence in `features/mfa/` or the new primitive · AC9
14. the primitive is exported from `app/ui`; `features/mfa/` renders no element · AC10
15. on a `200` carrying 10 codes: **none of the ten strings appears in the rendered output or in storage** · AC11
16. T68/T69/T70/T71/T72 cited by verification name and asserted present in `tasks.md`; no password field; no `.../recovery-codes` call · AC11, AC12

Case 5 is kept separate from case 4 on purpose: the silent re-send at `sessionBoundary.ts:126-130` fires only
when renewal *succeeds*, which it never does today, so a suite exercising only today's behaviour would leave
it latent until silent re-auth is built.

Case 15 is the one most easily got wrong: T67's happy path *receives* the next three tasks' subject matter,
so success must be observable **without** the codes on screen.

## Constraints

- **Security.** The code is a credential: never stored, never logged, never in a URL or query string, never
  sent anywhere but the contract path. The recovery codes in the response are stronger still — they are
  shown exactly once, by T68, and T67 must not be the surface that spends that one showing.
- **Module boundaries — the one that decides this task.** `agents.md:64` assigns single-flight 401 renewal
  to the client boundary and says *"Screens do not reimplement them."* Phase 0 measured that a `401` on a
  non-public operation makes the boundary renew (`sessionBoundary.ts:115,121`), that `accessToken.renew()`
  always rejects (`accessToken.ts:34`, OQ-T33-2), and that the failure handler then clears the token, sets
  the `session-ended` notice and navigates to sign-in (`cleanReauth.ts:68-89`). So **a wrong digit currently
  ends the session and tells the visitor something false.** The remedy must therefore be a *declaration at
  the `api/` layer*, not a `catch` in the screen — a screen suppressing that 401 would be exactly the
  reimplementation this rule forbids. `AUTH_PUBLIC_OPERATIONS` does not fit: it means *no bearer **and** no
  renewal*, and confirm needs the second without the first. The mechanism is Phase 5's; its location and
  its criterion (AC3) are fixed here.
- **Thread-safety / transactions.** Not applicable — single-threaded browser, no transaction. The relevant
  concurrency is the double-submit, and the server already closes it with an atomic conditional update.
- **Null handling.** The contract declares no error body for this path, so nothing optional is read out of
  one; `response.ok` is the only discriminator. On success, `data?.recoveryCodes` is **not read at all** —
  T68's field, and reading it here would be the first step toward spending its one showing.
- **Performance.** One request per submit. No retry, no polling, no automatic replay (`agents.md:65`
  forbids automatic replay of non-idempotent POSTs, and confirm is not idempotent).
- **Scope discipline.** Four files modified, two created. `api/client.ts` and `api/sessionBoundary.ts` are
  outside `features/mfa/` and are touched only as far as AC3 requires — logged as OQ-T67-1 for Phase 3 to
  challenge and Phase 4 to freeze.

## Open questions

- **OQ-T67-1 — the `api/` reach.** AC3 cannot be satisfied inside `features/mfa/` without violating
  `agents.md:64`, so T67 must modify `api/client.ts` (and possibly `api/sessionBoundary.ts`). That is
  outside the task's nominal surface but inside R11 clause 2, which is false if a wrong code ends the
  session. **Not a blocker** — proceeding on that reading, with the change held to the minimum. Phase 3
  should attack it; Phase 4 freezes it.
- **OQ-T67-3 — a second `auth.yaml` amendment.** Not needed under AC4's single generic line. Raised only
  because `design.md:131` already records *"an MFA-not-confirmed problem type. Not documented. Blocked on
  Q12."* **Not a blocker.**
- **Spec defect, logged not fixed** (`spec/` is never modified): `design.md` contradicts itself about this
  task's endpoint — L5 (`:29-30`) says `.../confirm` is built and in `auth.yaml`; §4c (`:127-130`) lists it
  under *"Not present in `auth.yaml` (do NOT invent)"* and says *"T19 is not built. Blocked on Q1."* `Q1` is
  struck through as resolved (`package.md:333-339`) and `auth.yaml:225` declares the path. R11 itself still
  ends *"Blocked on Q1"* (`requirements.md:36`), and `design.md:207` still annotates `mfa/` with `Q1`.

**Otherwise: no blockers.**
