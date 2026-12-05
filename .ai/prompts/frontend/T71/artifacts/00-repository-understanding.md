<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T71 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T71 — Disable needs password and code |
| **Verifies** | `disableMfaRequiresPasswordAndCode` |
| **Consumes** | — (entry phase) |

No code written. Everything below is measured in the tree at `6d33c58f`.

**The headline finding is a gap, not a pattern:** R12's precondition — *"an authenticated user **with
confirmed TOTP**"* — is **not observable by this client**. §5.1.

---

## 1 · Architecture

A Vite + React 19 SPA served under the basename `/app`, with a react-router route table in
`app/routes.tsx`. There is no persistence, no outbox and no events; "persistence" here means the browser,
and the standing rule is that **recovery codes and passwords are never written to it**.

| layer | |
|---|---|
| `app/ui/` | the **design system** — the only place in the bundle that renders an HTML element. 17 primitives after T70. Three rules, each enforced by a type: no `className`/`style`; no primitive accepts the attribute that is its own contract; no primitive carries user-facing copy |
| `app/` | the route table, the shell, the layouts, and the census suite that enforces the layer |
| `features/<area>/` | one screen per file, plus its named suites |
| `api/` | the typed client, the **session boundary**, the problem-detail reader, the rate-limit notice, cross-tab renewal and sign-out |
| `auth/` | the SAS/OIDC login flow, the callback, the token store, the sign-in notice |
| `i18n/catalogue.ts` | **every** user-facing string (L11); screens call `t()`, primitives never carry copy |
| `libs/ts/api-client` | a **generated** workspace package — `src/generated/auth.ts` and `oidc.ts`, produced from `contracts/api/*.yaml`, wrapped by `createAuthClient`/`createOidcClient` |

**Security posture of the client:** no credential is ever stored; the access token lives in memory in the
tab; a 401 on a protected call waits on **one** shared renewal and is re-sent once, and the re-send
bypasses every middleware so it cannot loop (`api/sessionBoundary.ts`). Interactive login is
**SAS-hosted** (L2) — the password and TOTP *login* steps are not this SPA's screens at all.

## 2 · What T71 touches

| exists today | |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | the only MFA screen — begin (T66), confirm (T67), codes (T68–T70). Routed at `MFA_PATH` = `account/mfa` |
| `app/ui/PasswordField.tsx` | T43's primitive. `label: ReactNode`, `value: string`, `onChange: (next: string) => void`, `aria-invalid` as a prop, `autoComplete` set **inside** |
| `app/ui/TotpCodeField.tsx` | T67's primitive, for exactly this kind of code |
| `features/account/ChangePasswordScreen.tsx` | **the nearest precedent**: two password fields, a four-state `status`, a typed `Rejection`, `POST /accounts/me/password` with `parseAs: 'stream'` |
| `api/client.ts` | `AUTH_PUBLIC_OPERATIONS` (5 entries) and **`AUTH_FINAL_401_OPERATIONS` (1 entry)** |
| `libs/ts/api-client/src/generated/auth.ts` | **already types the operation** — §3 |

| new | |
|---|---|
| the disable surface | where it lives is a **design question for Phases 1–2**, not Phase 0. `ACCOUNT_PATH` currently renders `ChangePasswordScreen`, and `MFA_PATH` renders the enrollment screen |
| `features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | the named suite |
| ~4 catalogue keys | labels for the two fields, the action, and the outcome |
| **no new primitive** | `PasswordField` + `TotpCodeField` already exist. **The first MFA task in five not to add one** |

## 3 · The operation, as generated

`contracts/api/auth.yaml:212-220` → `src/generated/auth.ts`:

```ts
disableMfaTotp: {
  requestBody: { content: { "application/json": components["schemas"]["PasswordAndTotpRequest"] } };
  responses: { 204: { content?: never } };
}
```

- **`DELETE /accounts/me/mfa/totp`**, `security: [bearerAuth]`, body **required**.
- `PasswordAndTotpRequest` (`:781`): `required: [currentPassword, code]`, `maxLength` 128 and 20.
- **Only `204` is declared.** No 400, 401, 403 or 404 — the same shape T67 met on confirm, whose header
  records that the server "can really answer 400 … 401 … 404 … and 409". The client must therefore handle
  statuses the contract does not describe, and `tsc` will not help it.

### 3.1 · It is the first `DELETE` this client sends

Measured: **no production call in `frontend/src` uses `.DELETE(`.** Three other DELETE operations are
generated (`revokeAllOwnSessions`, `revokeOwnSession`, `revokeApiKey`) and none is called yet. So T71 is
the first, and it is a **DELETE carrying a request body** — legal in `fetch` and typed by the generated
client, but the first of its kind here.

## 4 · Established patterns to follow

| | |
|---|---|
| **copy** | every string from `i18n/catalogue.ts` through `t()`; the suite asserts the rendered words, and two cross-suite "permitted copy" tables must gain rows (`loginChallengeRunsInsideSasFlow…`, `sasRefusalForUnenrolled…`) |
| **primitives** | screens render no elements. Adding a primitive means **sixteen census sites**, three of them in suites outside the census file; every count is **derived from a failing assertion**, never predicted |
| **requests** | the typed client only; `lintRejectsHandWrittenBackendFetch` forbids a hand-written `fetch` to the backend. `parseAs: 'stream'` on any response the screen does not read, enforced by `generatedClientCallsDoNotParseBodiesTheyNeverRead` |
| **errors** | `api/problemDetail.ts` reads RFC 9457; uniform-copy suites forbid leaking which of several causes failed |
| **focus** | L11's managed focus: after a step completes, focus moves to the heading so the visitor reads from the top |
| **config** | none for this task. (Backend convention — flat `application.properties`, never YAML — does not apply to the SPA) |

## 5 · Known gaps and unknowns

### 5.1 · The client cannot tell whether MFA is enrolled — and R12's precondition depends on it

R12 opens *"WHEN an authenticated user **with confirmed TOTP** asks to disable MFA"*. Measured, there is
no way to evaluate that:

- **`AccountResponse` has no MFA field** (`auth.yaml:730-746`: `accountUuid`, `email`, `emailVerified`,
  `status`, `createdAt`). `/accounts/me` cannot answer it.
- **`amr` / `acr` describe the LOGIN, not the enrollment** (`token-claims.md:49-50`): `amr` is
  `["pwd","otp"]` *"if TOTP/recovery-code verification was completed **this login**"*. So `otp` present
  implies enrolled, but **absent implies nothing** — a visitor who enrolled through T66–T70 in this very
  session signed in before enrolling and carries `["pwd"]`. And **nothing in the SPA reads either claim
  today** (measured: zero non-comment hits).
- The only positive signal is that **`POST /accounts/me/mfa/totp` answers 409 when already confirmed** —
  but that is a *write* operation used as a probe, and T70's notes record that a second begin "answers
  409 — and the step it belonged to has rolled."

**I do not know** how the screen is meant to establish the precondition, or whether it is meant to at
all. Three readings are open (offer the action unconditionally and let the server answer; probe; or add a
contract field), they differ in observable behaviour, and **choosing is Phase 1/2's job, not Phase 0's.**
Logged as the task's first open question.

### 5.2 · `DELETE /accounts/me/mfa/totp` almost certainly belongs in `AUTH_FINAL_401_OPERATIONS`

That set has **one** entry today, `POST /accounts/me/mfa/totp/confirm`, and `isFinal401`
(`sessionBoundary.ts:122-124`) keys on `` `${request.method} ${schemaPath}` `` **and** the absence of a
`www-authenticate` header.

T71's request **carries a credential in its body**, so a 401 from it means *"the password or the code was
rejected"* — not *"the session is over"*. Without an entry, T67's exact failure returns: **one mistyped
digit ends the tab's session and tells the visitor so falsely.** T71 would be the **second** entry and
the **first non-POST**.

**And that puts T67's `F6` in scope rather than carried.** `WWW-Authenticate` is **not CORS-safelisted**,
so D1's second term degrades silently on any cross-origin surface — and T71 doubles the number of
operations that depend on it. Five reviews have carried `F6` unexamined; this is the first task since T67
whose own design rests on it.

### 5.3 · Smaller, recorded

- **`PasswordAndTotpRequest.currentPassword` has `maxLength: 128`**, which `OQ-T55-6` records as *"the
  SERVER's policy ceiling … documentation, not the enforcement"*. Whether the client bounds the field or
  lets a 400 come back is a Phase 2 decision with a precedent in `features/account/passwordLength.ts`.
- **Five stale `spec/` markers** still say R12 is *"Blocked on Q1"* (`requirements.md:38`) and that this
  endpoint is *"Not present in `auth.yaml` (do NOT invent)"* (`design.md:126-128`), though Q1 closed on
  2026-10-08 and the operation is declared. Carried from T70's Phase 12; `spec/` is not editable.
- **No `minItems`/`maxItems` on `recoveryCodes`** — T70's finding, relevant only if T71 touches the codes,
  which it should not.
- **Docker is down**, so T67's outstanding manual check (the two 401 shapes under `curl`) still cannot be
  run — and §5.2 makes it more relevant than it was.

## 6 · Testing conventions

Vitest + jsdom, one named suite per task, plus a **mutation harness** per task
(`.ai/prompts/frontend/T<n>/artifacts/07-mutation-harness.py`) that mutates production source, runs the
suite, and scores each row `own` / `inherited` / `survivor` / `broken`, with a **canary** row that must
die. A clean scoreboard is **not** sufficient: the standing discipline is a **per-case audit** — every
case must be targeted by at least one row, and every negative assertion must be shown capable of failing.

Gates: the named suite, the whole suite (**2546 / 2546**, 55 files), `tsc --noEmit`, `oxlint src`.
jsdom has no `navigator.clipboard` (T70 stubs it) and its `window.location` never moves under a memory
router — read `router.state.location` instead. There is no Testcontainers, no `Clock` and no ArchUnit in
this package; the census suite plays ArchUnit's role for the design-system layer.

**Phase 0 complete.**
