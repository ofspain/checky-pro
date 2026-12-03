<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T67 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

No design, no code.

---

## 1 · Business rules

| ID | One sentence | Where |
|---|---|---|
| **R11** | A voluntary TOTP enrollment shows the `otpauth://` URI and QR, **requires a live code to confirm**, then shows the 10 recovery codes exactly once with an explicit acknowledgement, and stores none of them. | `requirements.md:34-36` |
| R29 | If the session expires mid-task the SPA may keep only **non-sensitive** form input in `sessionStorage` (15-min TTL) and never tokens, passwords, recovery codes, API keys or PII. | `requirements.md:101-103` |
| R30 | An identity-related error shows identical copy, redirect and treatment across every account and token state. | `requirements.md:104-105` |

**T67 is R11's second clause and only that clause.** Clause 1 (URI + QR) is T66, CLOSED. Clause 3 (recovery
codes exactly once) is T68, their non-persistence T69, their acknowledgement T70.

R29's relevance is **negative and worth stating**: the carve-out it permits does not reach a TOTP code. A
code is a credential, so the "non-sensitive mid-task form input" permission does not cover it — and it is
live for seconds, so resuming one would be useless even if it were permitted. Nothing about the code is
stored.

R30's relevance is also negative. R30 and L4 govern **unauthenticated or low-trust** surfaces; the confirm
caller already holds this account's bearer token. `MfaExceptionHandler`'s sibling handler states the general
form of this reasoning in the backend's own words for the password case — *"not enumeration-sensitive — the
caller is already authenticated as this account"* — so a specific "that code was not accepted" line is
**not** an L4/R30 violation. Whether the screen may actually show one is a different question, settled by
the contract rather than by the privacy rule (§4, AC4).

## 2 · Locked decisions that constrain this task

| ID | The constraint, as it bites here | Where |
|---|---|---|
| **L6** | Every backend call goes through `libs/ts/api-client`; the confirm path is a **schema path** the generated client resolves, never a template literal. | `design.md:38-39` |
| **L5** | The SPA's wizard is the voluntary-enrollment *and* the privileged-bootstrap path; `RoleService.assignRole` refuses MERCHANT/ADMIN without a **confirmed** enrollment (409). So an unconfirmable enrollment blocks every future merchant — the confirm step is the gate that makes T66's begin step count. | `design.md:27-37` |
| **L9** | Single origin. No second origin may be contacted; the only request this task makes is the contract path. | `design.md:44-45` |
| **L11** | Keyboard operation, WCAG AA, **managed focus across MFA steps**, live regions for async results, catalogue-only strings. Confirm is a *step*, so the focus move is in scope, not optional polish. | `design.md:47-48` |
| **L3** | Tokens in memory only — and by `agents.md`'s storage rule, no recovery code, password or credential in any storage. | `design.md:13-20` |
| **L16** | The entire `sessionStorage` carve-out is PKCE/resume state plus non-sensitive R29 form input. A TOTP code is in neither list, so it is stored nowhere. | `design.md:58-60` |
| **L14** | The route set is fixed; `account/mfa` already exists and is session-gated. **T67 adds no route**, and a new one would need an ADR. | `design.md:53-56` |
| **agents.md:64-65** | **"The client boundary owns single-flight 401 renewal … Screens do not reimplement them."** | `spec/frontend/agents.md:64` |
| **agents.md:66-67** | Errors are RFC 9457; the UI maps **problem types** to copy and never shows internal detail. | `spec/frontend/agents.md:66` |
| **agents.md:58** | Recovery codes are shown exactly once — T68's rule, named here because T67's success response carries them and must not display or keep them. | `spec/frontend/agents.md:58` |

**`agents.md:64` is the governing rule for this task's central problem**, and it points the fix away from the
screen. Phase 0 §5.2 measured that a wrong confirm code returns 401 and that a 401 on a non-public operation
drives the boundary into a renewal which always fails, ending the tab's session. A screen that caught that
401 and suppressed the consequence would be *"reimplementing single-flight 401 renewal"*, which this LOCKED
rule forbids. **The remedy therefore belongs at the boundary or in its configuration, not in
`features/mfa/`.** That is an extraction, not a design: Phase 2 chooses the mechanism.

## 3 · Files involved

### Read / extend (existing)

| File | Why |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | T66's screen; holds the `status`/`provisioningUri` state the confirm step continues from. |
| `frontend/src/app/ui/index.ts` + a new field | No primitive can hold a 6-digit code (Phase 0 §5.1); `index.ts`'s header names this task as the one that should add it. |
| `frontend/src/api/client.ts` | `AUTH_PUBLIC_OPERATIONS` lives here; whatever expresses "this 401 is final" most likely lives beside it. |
| `frontend/src/api/sessionBoundary.ts` | `:115` is the 401 gate; `:121` the renewal. |
| `frontend/src/api/problemDetail.ts` | `classifyRejection` — two types only, neither of them MFA. |
| `frontend/src/i18n/catalogue.ts:287-300` | The `mfa` group; six keys, none about confirming. |
| `frontend/src/features/account/ChangePasswordScreen.tsx` | The reference pattern: `Form`, local guard, separate `status`/`rejection`, focus on arrival and success but not failure. |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Will read any new feature source as text. |

### New

| File | What |
|---|---|
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | The named suite. Filename **is** the verification name (`package.md:193`). |
| a code field in `frontend/src/app/ui/` | Name and props are Phase 2's. |

**Unchanged by this task:** `qr/encodeQr.ts`, `app/ui/QrSymbol.tsx`, `app/routes.tsx`.

## 4 · Dependencies

### Contract — `POST /accounts/me/mfa/totp/confirm`

`contracts/api/auth.yaml:225-244` · `operationId: confirmMfaTotpEnrollment` · `security: [bearerAuth]`

- **Request:** `TotpCodeRequest` (`:774-780`) — `required: [code]`, `code: string, maxLength: 20`.
  **No `minLength`, no `pattern`, and the bound is 20 rather than 6.** The contract does not say a TOTP code
  is six digits, so neither may the client *as a contract claim*; a six-digit expectation in the UI is an
  affordance, not validation, and the server remains the only authority.
- **Response, declared:** `200` with `RecoveryCodesResponse` (`:793-800`) — `recoveryCodes: string[]`,
  *"Returned exactly once. Never retrievable again after this response."*

### What the server actually returns — **five statuses, one declared**

Read from `MfaService.confirm` (`services/auth/.../MfaService.java:117-143`) and
`MfaExceptionHandler`:

| Status | Cause | Problem type | Declared in `auth.yaml`? |
|---|---|---|---|
| `200` | valid live code | — | **yes** |
| `400` | blank `code`, rejected by framework validation before `MfaService` is reached | `VALIDATION_ERROR` | no |
| `401` | wrong or stale code | `MFA_INVALID_CODE` | no |
| `404` | no pending enrollment for this account | `MFA_NOT_ENROLLED` | no |
| `409` | already confirmed, or a race lost to a concurrent confirm | `MFA_ALREADY_ENROLLED` | no |

`grep -c "problem+json" contracts/api/auth.yaml` → **3**, all of them T56's, none on this path. So
`classifyRejection` has no type to recognise here and the generated client exposes no typed `error` for
confirm. **A reason shown on screen would be a field the contract does not define** — the same position
T66 took, and the same one `ChangePasswordScreen`'s header records as having governed *it* until T56
amended the contract.

### Backend behaviour this task depends on — now established, not assumed

`MfaService.confirm`'s own Javadoc (`:105-107`): **"A wrong code records `mfa.failed` (R29) and mutates
nothing."** Measured consequences for the screen:

1. **The pending enrollment survives a failed confirm.** The retry path is *"type the code again"*, not
   *"start enrollment over"*. The secret, the URI and the QR on screen all stay valid. This closes Phase 0
   §5.6's second unknown.
2. **A second successful confirm is a 409, not a second set of codes.** `confirmIfUnconfirmed` is an atomic
   conditional update and a `0`-row result throws before any recovery code is generated. So a double-submit
   cannot produce two sets of codes — which matters because T68 owns "exactly once" and would otherwise
   inherit a client-side race.
3. **Every failed attempt is audited** as `mfa.failed`. A client that silently re-sends the same wrong code
   writes two audit rows for one user mistake (Phase 0 §5.2, step 3's sibling).

### Code dependencies

`createAuthApi` · `tabSessionBoundary` · `useTranslation` · the `app/ui` primitives · `clearAccessToken` and
`resetTabSessionBoundary` (test teardown only).

### Config keys

**None.** The issuer name is the backend's `MFA_ISSUER_NAME`; nothing client-side configures this task.

## 5 · Acceptance criteria

All trace to **R11 clause 2** unless noted.

| AC | Criterion |
|---|---|
| **AC1** | A valid code submitted to the confirm step reaches `POST /accounts/me/mfa/totp/confirm` through the **generated client** with the tab's bearer token, body `{ code }`, and the screen treats the `200` as success. (R11; L6) |
| **AC2** | **A non-200 is never treated as success.** No response other than `response.ok` advances the flow — enumerated over the five statuses the server can actually send, not just the one the contract declares. (R11) |
| **AC3** | **A rejected code leaves the visitor signed in and on the form, able to retry.** The 401 does not clear the access token, does not set the `session-ended` notice and does not navigate to sign-in. (R11; `agents.md:64`) |
| **AC4** | A rejected code shows **one failure line from the catalogue**, with no server `detail`, no `type`, no status and no stack trace. (R11; `agents.md:66`) |
| **AC5** | An **empty** code is refused locally and **no request leaves** — the same guard `ChangePasswordScreen` justifies, and here it also avoids a `mfa.failed` audit row for a user who typed nothing. (R11) |
| **AC6** | The code is **stored nowhere**: enumerated over `localStorage.setItem`, `sessionStorage.setItem`, `indexedDB`, `document.cookie`, `navigator.clipboard.writeText`. (L3, L16, R29) |
| **AC7** | **No second origin** — the confirm step makes exactly one same-origin request, adds no `img`/`iframe`/`script`/`link`. (L9) |
| **AC8** | The code field is **keyboard-operable and labelled from the catalogue**, and focus is managed across the step. (L11) |
| **AC9** | Every user-facing string is a catalogue key; **set equality** between the `mfa.*` keys the screen uses and those `en.mfa` declares, and no literal sentence in production source. (L11; `agents.md:97`) |
| **AC10** | The field renders **through a design-system primitive**; no element is rendered in `features/mfa/`. (`app/ui/index.ts`'s layer rule) |
| **AC11** | **The success response's recovery codes are not displayed, not acknowledged and not stored by T67.** T68, T69 and T70 own them, cited by verification name and asserted still present in `tasks.md`. |
| **AC12** | The confirm step claims nothing owned by **T68, T69, T70, T71, T72** — in particular it sends no password (T71's) and never calls `/accounts/me/mfa/recovery-codes` (T72's). |

**AC3 is the task.** The other eleven are the ones a careful reading of R11 would produce anyway; AC3 exists
because Phase 0 measured that the tree as it stands fails it, and fails it in a way that looks like a
session problem rather than a wrong code.

## 6 · Tests required

**The named test** (`package.md:193`, `enrollmentConfirmRequiresLiveCode` → R11):
`frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx`.

Boundary and failure cases the ACs imply:

| # | Case | AC |
|---|---|---|
| 1 | a valid code → one `POST` to the contract path, bearer present, body `{ code }`, success state reached | AC1 |
| 2 | **each of 400, 401, 404, 409** → failure state, never success (four cases, enumerated) | AC2 |
| 3 | a transport rejection → failure state | AC2 |
| 4 | after a 401: the access token is **still held**, no `session-ended` notice is set, the router did not leave the MFA route | AC3 |
| 5 | after a 401: the confirm request was sent **exactly once** — no silent re-send | AC3 |
| 6 | after a failure the code field is still mounted and a second submit is possible, and it succeeds on a 200 | AC3 |
| 7 | the failure line equals the catalogue value exactly, and the rendered output contains no `detail`/`type`/status substring from the problem document | AC4 |
| 8 | an empty code: zero `fetch` calls | AC5 |
| 9 | a whitespace-only code: zero `fetch` calls (the guard is on content, not on length) | AC5 |
| 10 | storage enumeration via spies on `Storage.prototype.setItem`/`removeItem`, cookies, plus a source scan | AC6 |
| 11 | element enumeration + exactly one same-origin request + an off-origin source scan | AC7 |
| 12 | the field is reachable and operable by keyboard; its label comes from `t()`; focus lands where L11 requires | AC8 |
| 13 | `mfa.*` key set equality, and no literal sentence in `features/mfa/` or the new primitive | AC9 |
| 14 | the new primitive is exported from `app/ui`, and `features/mfa/` renders no element | AC10 |
| 15 | on a 200 whose body carries 10 recovery codes: **none of the ten strings appears in the rendered output**, and none is written to storage | AC11 |
| 16 | T68/T69/T70/T71/T72 cited by verification name and asserted present in `tasks.md`; no password field; no call to `/accounts/me/mfa/recovery-codes` | AC11, AC12 |

Case 15 is the one most easily got wrong. T67's happy path *receives* the next three tasks' subject matter,
so "success" must be a state change the suite can see **without** the codes being on screen. What that state
looks like is Phase 2's design question; that it must be asserted negatively is this phase's extraction.

Case 5 deserves its own row rather than folding into case 4: the re-send at `sessionBoundary.ts:126-130`
happens only when renewal *succeeds*, which it never does today. So a suite that only exercises today's
behaviour would pass while the re-send stayed latent for whenever silent re-auth is built. Asserting the
request count pins it now.

## 7 · Open questions

- **OQ-T67-1 — may the 401-is-final declaration touch `api/`?** `agents.md:64` puts 401 renewal in the
  boundary and forbids a screen reimplementing it, so AC3's remedy cannot live in `features/mfa/`. But
  `api/client.ts` and `api/sessionBoundary.ts` are outside T67's nominal surface, and the guardrails forbid
  scope beyond this task. **Reading:** AC3 is inside R11 clause 2 — "confirmation succeeds only with a valid
  live code" is false if a wrong code ends the session — so the minimum change that satisfies it is in
  scope, and `agents.md:64` dictates where it goes. Logged so Phase 3 can challenge it and Phase 4 can
  freeze it; not a blocker.
- **OQ-T67-2 — one screen or two?** Carried from Phase 0 §5.6. Phase 2's call.
- **OQ-T67-3 — a second `auth.yaml` amendment?** The owner approved T56's amendment **for T56 only**. T67
  needs none if AC4 shows one generic line, which is what this extraction assumes. Not a blocker; raised
  because `design.md:131` separately lists *"an MFA-not-confirmed problem type. Not documented. Blocked on
  Q12"*, so the gap is already known to the spec in a neighbouring form.
- **Not a blocker, a spec defect — `design.md` contradicts itself about this task's endpoint.** `design.md`
  **L5** (`:29-30`) says *"the self-service endpoints (auth T19) are now built — `POST .../totp`,
  `.../confirm` … all in `auth.yaml`"*, while `design.md` **§4c** (`:127-130`) lists
  `accounts/me/mfa/totp/confirm` under *"Not present in `auth.yaml` (do NOT invent; each blocks what it
  names)"* and states flatly *"T19 is not built. Blocked on Q1."* Both sentences are in the same document.
  `Q1` is **resolved and struck through** at `package.md:333-339`, which says all four endpoints are
  *"implemented and documented in `contracts/api/auth.yaml`"*, and `auth.yaml:225` declares this one. T66
  logged this block; **T67 is the task it names directly**, so a reader following §4c would conclude T67
  must not be built. `requirements.md:34-36` still ends R11 with *"Blocked on Q1"* and `design.md:207`
  still annotates `mfa/` with `(R11–R13; Q1)`. **Logged, not fixed: `spec/` is never modified.**

---

**Phase 1 complete.** One artifact. No design, no code.
