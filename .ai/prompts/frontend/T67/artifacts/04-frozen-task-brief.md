<!-- MODEL: Claude Opus 5 — Phase 4 (Frozen Task Brief). -->

# frontend · T67 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` (Kimi 2.7), `artifacts/03b-author-counter-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |
| **Status** | **FROZEN** |

Downstream phases implement this document and do not renegotiate it.

---

## 1 · The one decision this freeze exists to make

Both Phase 3 artifacts agree on the problem and disagree on the remedy. Kimi's §1.1/§1.4 proposes a set
keyed on the **operation** — `AUTH_FINAL_401_OPERATIONS`, matched as `"<METHOD> <schemaPath>"` — and calls it
*"the smallest change that satisfies AC3"*. The counter-challenge's **F1** shows it is smaller than the
problem, because **two unrelated causes produce a 401 on that one request** and the operation cannot tell
them apart.

**This is measured, not reasoned.** T31 ran it against the real auth service on **2026-10-31** and recorded
the result in `frontend/src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:1917-1920` and
`:41-43`:

> `WWW-Authenticate: Bearer error="invalid_token", error_description="An error occurred while attempting to
> decode the Jwt: Malformed token", error_uri="https://tools.ietf.org/html/rfc6750#section-3.1"`

— with, in that file's own words, *"**empty body**, and the detail in a header"*. `SecurityChainsConfig:88`
registers `oauth2ResourceServer` with **no custom `authenticationEntryPoint`**, so that is Spring's default
`BearerTokenAuthenticationEntryPoint` answering, and it answers that way for every bearer-backed path
including this one.

| 401 on `POST /accounts/me/mfa/totp/confirm` | body | `WWW-Authenticate` |
|---|---|---|
| **wrong or stale TOTP code** — `MfaExceptionHandler:59-65`, a normal MVC advice returning `ProblemDetail` | `application/problem+json`, type `MFA_INVALID_CODE` | **absent** |
| **the tab's access token has expired** — the resource-server filter, before the dispatcher | **empty** | **present**, `error="invalid_token"` |

Under an operation-keyed rule, the second row never renews. A visitor whose token expires mid-enrollment is
told *"we could not confirm your setup"*, types a freshly generated, perfectly live code, and is told the
same thing again — permanently. The brief would have traded a wrong sign-out for an inescapable dead form,
and the second failure is harder to diagnose because the copy actively misdirects.

### FROZEN — D1 · the discriminator is the response, and it is a header

Keep Kimi's declarative shape; add the term F1 requires.

```
A 401 is FINAL (returned to the caller, no renewal) when BOTH hold:
  1. the operation is listed in AUTH_FINAL_401_OPERATIONS, and
  2. the response carries NO `WWW-Authenticate` header.
Otherwise the existing behaviour is unchanged: renew once, re-send once, report failure once.
```

Three properties make this the right rule rather than merely a working one:

- **It is a header, so no body is read.** F2's second half dissolves: nothing calls `response.json()` or
  `.text()` in the middleware, no stream is consumed, and every screen that reads its own response body
  still can. `api/problemDetail.ts` therefore needs **no change** (F9 resolved by construction).
- **It is opt-in and bounded.** The set holds exactly one entry, so no other operation's behaviour changes
  at all. This is the part of Kimi's §11 risk answer that was right.
- **It fails in the safe direction.** If the signals were ever to change, an unlisted-shaped 401 falls
  through to *renew*, which is today's behaviour — never to "final", which is the new one.

`AUTH_PUBLIC_OPERATIONS` is **not** reused, and the reason is frozen here so no later phase re-proposes it:
that set means *sent without a bearer **and** its 401 never renews*. Confirm needs the second property and
must not have the first.

**Rejected:** Kimi's Option B (per-request header from the screen) — a screen setting transport semantics is
the reimplementation `agents.md:64` forbids. Kimi's Option C (a boundary-less client for one call) — it would
have to attach the bearer itself, duplicating the boundary.

## 2 · Phase 3 disposition

### Kimi 2.7 (`03-design-challenge.md`)

| Section | Decision |
|---|---|
| §1 the central problem | **Accepted** — correctly identified, and independently reached. |
| §1.1 Option A as the mechanism | **Accepted in shape, AMENDED in substance** — see D1. The set survives; the operation alone does not decide. |
| §1.2 Option B, §1.3 Option C | **Accepted as rejections**, with the reasons as written. |
| §1.4 *"the two callers in `client.ts` and `oidc.ts`"* | **Corrected.** There is no `frontend/src/api/oidc.ts`; `ls frontend/src/api/` lists eleven files and none is that. `createOidcApi` is at `client.ts:76`, beside `createAuthApi`. Both callers are in one file. |
| §2 the primitive — name, `type="text"`, `inputMode`, `autoComplete`, **no `maxLength`**, forwarded ref, `aria-invalid`/`aria-describedby` | **Accepted in full.** `TotpCodeField` over `CodeField` for the reason given. §2.3's refusal of `maxLength={6}` is the same point as F8 and is adopted as D2. |
| §3.2 the flat state union | **Accepted** as D3. |
| §3.3 the transition table | **Accepted with one amendment** — see D5; four statuses may share one state, but not copy that asserts the code was wrong. |
| §3.4 keep the URI and QR visible but inert on success | **REJECTED** — see D4. |
| §4 refuse empty in the screen, not the primitive | **Accepted** as D8. |
| §5 focus rules | **Accepted** as D7. |
| §6.1 the `confirming` guard | **Accepted** as D6 (= F7). |
| §6.2 *"there is no silent re-send"* | **Accepted, with its reasoning narrowed.** True under D1, but also true today for an unrelated reason — renewal always rejects, so the re-send at `sessionBoundary.ts:126-130` never runs. The case must therefore assert the request **count**, not infer it from the mechanism. |
| §7 recovery codes: do not read, render or store | **Accepted in full** as D11. §7.1's *"must not destructure `data.recoveryCodes`"* is adopted verbatim as an AC. |
| §8 five catalogue keys | **Accepted** as D9, with AC13's wording tightened per F10. |
| §9 OQ-T67-1 resolved, OQ-T67-3 not needed, spec defect not a blocker | **Accepted.** |
| §10 files | **Accepted with one addition** — see D10 and F5. |
| §11 *"does the boundary change affect other operations?"* | **Accepted as an answer to a different question.** The set is indeed opt-in; the hazard was never other operations. |
| §12 the 14-case shape | **Accepted as a floor**, superseded by §7's 21 cases. Its case 3 asserting the token **and** the notice **and** the route is adopted (= F6). |

### Author's counter-challenge (`03b-author-counter-challenge.md`)

| # | Decision |
|---|---|
| **F1** Critical — operation-keyed is wrong | **ACCEPTED.** D1. |
| **F2** blast radius, and the body is consumable once | **ACCEPTED**, and dissolved by D1's header-only test. |
| **F3** 404 and 409 can never be retried | **ACCEPTED.** D5. |
| **F4** nothing says what success shows | **ACCEPTED** — and credited to Kimi, which answered it independently in §3.4 and §8. D4. |
| **F5** the sized excusal in the design-system suite | **ACCEPTED.** D10. |
| **F6** assert the token directly, not via the route | **ACCEPTED.** AC3. |
| **F7** no in-flight guard | **ACCEPTED.** D6. |
| **F8** a `maxLength={6}` field | **ACCEPTED**, and credited to Kimi §2.3. D2. |
| **F9** `problemDetail.ts` forbidden yet needed | **MOOT** under D1 — no body is read, so the module is untouched and stays on *NOT to modify*. |
| **F10** `mfa.submitting` already means the begin step | **ACCEPTED.** D9, AC13. |
| **F11** the whitespace guard mirrors `@NotBlank` | **ACCEPTED, with its own correction applied**: `@NotBlank` fails before `MfaService` is reached, so no `mfa.failed` audit row is written server-side either way. The TIB's parenthetical claiming an audit row is saved is **struck**; what AC5 saves is the round trip. |
| **F12** case 15's fixture must be unfakeable | **ACCEPTED.** AC12 pairs the negative with a positive. |

## 3 · Frozen decisions

| # | Decision |
|---|---|
| **D1** | A 401 is final iff the operation is in `AUTH_FINAL_401_OPERATIONS` **and** the response carries no `WWW-Authenticate` header. The set holds exactly `'POST /accounts/me/mfa/totp/confirm'`. Both callers are in `api/client.ts`. |
| **D2** | **`TotpCodeField`** in `app/ui/`: `type="text"`, `inputMode="numeric"`, `autoComplete="one-time-code"`, **no `maxLength`, no `pattern`, no digits-only check**; label from the screen; forwarded ref to the `<input>`; `aria-invalid` and `aria-describedby` accepted as computed state; no `className`, no `style`. |
| **D3** | One flat status: `'submitting' \| 'ready' \| 'confirming' \| 'confirmed' \| 'failure'`, plus `failureContext: 'begin' \| 'confirm'`. |
| **D4** | **On `confirmed`, the code field, the QR and the provisioning URI are all unmounted**, and only `mfa.confirmSuccessMessage` remains. This overrides Kimi §3.4. The reason is not tidiness: `MfaEnrollmentScreen.tsx:27-30` records that **the URI is secret material** — the TOTP secret is encoded inside it and there is no separate secret field. Once enrollment is confirmed the URI has no remaining use, so leaving it rendered extends a secret's exposure for a convenience nobody asked for. Kimi's disorientation worry is real and is answered by the success line, not by keeping the secret on screen. |
| **D5** | **One failure line, and it must be true of all four statuses.** 401 and 400 are retryable; **404** (`MFA_NOT_ENROLLED` — no pending enrollment) and **409** (`MFA_ALREADY_ENROLLED` — already confirmed) are not. The copy therefore asserts nothing about the code and offers both routes: try again, or start the setup again. Wording that says the *code* was wrong is forbidden, because for two of the four statuses it is false. |
| **D6** | `submit` returns early while `status === 'confirming'`. |
| **D7** | Focus: `ready` → the heading (T66's rule, unchanged); confirm **failure** → the code field; `confirmed` → the heading. Never while `confirming`. |
| **D8** | The code is trimmed and an empty result is refused in the **screen**, before any request leaves. |
| **D9** | Five new catalogue keys, all distinct from T66's six: `mfa.totpCodeLabel`, `mfa.confirmAction`, `mfa.confirming`, `mfa.confirmFailureMessage`, `mfa.confirmSuccessMessage`. **`mfa.submitting` is not reused** — it reads *"Preparing your setup code…"*, which is the begin step. |
| **D10** | `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` **is modified by this task**: the two-element excusal is a hardcoded, sized exception and grows from two rows to three. At least eight sites: `:60`, `:155-159`, `:193-194`, `:476`, `:672-673`, `:687`, `:852-860`, `:892-894`. That file's `:496` already records this trap being stepped in once. |
| **D11** | `data.recoveryCodes` is **not read, not destructured, not passed anywhere**. Success is `response.ok` and nothing else. |
| **D12** | **No `auth.yaml` amendment** (OQ-T67-3 closed as not needed). No new route (L14). No change to `qr/encodeQr.ts`, `QrSymbol`, `routes.tsx`, `problemDetail.ts`, `cleanReauth.ts` or `accessToken.ts`. |

## 4 · Scope

**In:** the confirm step on `MfaEnrollmentScreen`; `TotpCodeField`; D1's boundary change; five catalogue
keys; the design-system suite's third excusal row; the named suite.

**Out:** displaying, acknowledging, counting or storing the recovery codes (T68, T69, T70); disabling MFA
(T71); regenerating codes (T72); any client-side judgement of whether a code is live; any contract
amendment; any new route.

## 5 · Files

### Create
| Path |
|---|
| `frontend/src/app/ui/TotpCodeField.tsx` |
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` |

### Modify
| Path | Change |
|---|---|
| `frontend/src/api/sessionBoundary.ts` | `middleware` accepts `final401Operations`; `onResponse` returns the 401 unchanged when D1's two terms hold. |
| `frontend/src/api/client.ts` | Export `AUTH_FINAL_401_OPERATIONS`; pass it in `createAuthApi` and `createOidcApi` (**both are in this file**). |
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | The confirm form, D3's state, D4's success, D6's guard, D7's focus. |
| `frontend/src/i18n/catalogue.ts` | D9's five keys. |
| `frontend/src/app/ui/index.ts` | Export `TotpCodeField`. |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | D10. |

### NOT to modify
`spec/**` · `contracts/api/auth.yaml` · `frontend/src/features/mfa/qr/encodeQr.ts` ·
`frontend/src/app/ui/QrSymbol.tsx` · `frontend/src/app/routes.tsx` · `frontend/src/api/problemDetail.ts` ·
`frontend/src/auth/cleanReauth.ts` · `frontend/src/auth/accessToken.ts` ·
`frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx`

## 6 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | A valid code reaches `POST /accounts/me/mfa/totp/confirm` through the generated client with the tab's bearer and body `{ code }`, and the `200` reaches the **`confirmed`** state, which renders `mfa.confirmSuccessMessage`. (R11, L6) |
| **AC2** | No non-`200` reaches `confirmed` — enumerated over `400`, `401`, `404`, `409` and a transport rejection. (R11) |
| **AC3** | After a `401` **with a problem body and no challenge**: `accessToken.current()` is **unchanged**, no sign-in notice is set, the route is still the MFA route, and the request was sent **exactly once**. All four asserted independently. (R11, `agents.md:64`) |
| **AC4** | After a `401` **with a `WWW-Authenticate: Bearer error="invalid_token"` challenge and an empty body**: the boundary **still renews**, and the session-ended path still runs. This is the case that separates D1 from the mechanism it replaced. |
| **AC5** | An empty or whitespace-only code is refused locally and **no request leaves**. (R11) |
| **AC6** | One failure line from the catalogue, true of all four statuses, asserting nothing about the code; no server `detail`, `type`, status or stack trace is rendered. (D5, `agents.md:66`) |
| **AC7** | A second submit while one is in flight produces **no second request**; two rapid submits send exactly one. (D6) |
| **AC8** | The code is stored nowhere — `localStorage.setItem`, `sessionStorage.setItem`, `indexedDB`, `document.cookie`, `navigator.clipboard.writeText`. (L3, L16, R29) |
| **AC9** | No second origin: exactly one same-origin request; no `img`/`iframe`/`script`/`link` added. (L9) |
| **AC10** | The field is keyboard-operable, labelled from `t()`, and focus lands per D7 in all three states. (L11) |
| **AC11** | `maxLength`, `pattern` and any digits-only check are **absent**: a 20-character non-numeric code **reaches the transport**. (D2) |
| **AC12** | On a `200` carrying ten distinctive recovery codes: **none appears in the rendered output or in any storage**, and the same render **does** reach `confirmed` — the negative is paired with a positive so the case cannot pass by rendering nothing. (D11, `agents.md:58`) |
| **AC13** | Set equality between the `mfa.*` keys used and those `en.mfa` declares; no literal sentence in production source; and **each of D9's five keys renders in the state it names** — set equality alone would not catch a key whose copy belongs to another step. (L11, F10) |
| **AC14** | `TotpCodeField` is exported from `app/ui`, renders exactly a `<label>` and an `<input>` in that order, and `features/mfa/` renders no element. (D2, D10) |
| **AC15** | On `confirmed`, the QR, the provisioning URI and the code field are all **absent** from the render. (D4) |
| **AC16** | Nothing owned by T68, T69, T70, T71 or T72 is claimed — cited by verification name and asserted present in `tasks.md`; no password field; no call to `/accounts/me/mfa/recovery-codes`. |

## 7 · Required tests

`frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` — 21 cases:

| # | Case | AC |
|---|---|---|
| 1 | valid code → one POST, contract path, bearer, body `{ code }`, `confirmed` reached and its line rendered | AC1 |
| 2-5 | `400`, `401`, `404`, `409` → failure, never `confirmed` | AC2 |
| 6 | transport rejection → failure | AC2 |
| 7 | after a problem-body `401`: token unchanged | AC3 |
| 8 | after a problem-body `401`: no sign-in notice set | AC3 |
| 9 | after a problem-body `401`: still on the MFA route | AC3 |
| 10 | after a problem-body `401`: exactly one request sent | AC3 |
| 11 | **a challenge `401` with an empty body: renewal is attempted and the session-ended path runs** | **AC4** |
| 12 | after a failure the field is still mounted and a second submit succeeds on a `200` | AC2, AC3 |
| 13 | empty code → zero fetch calls; whitespace-only code → zero fetch calls | AC5 |
| 14 | the failure line equals the catalogue value; no `detail`/`type`/status substring is rendered | AC6 |
| 15 | two submits in flight → exactly one request | AC7 |
| 16 | storage enumeration (spies on `Storage.prototype`, cookies, clipboard) plus a source scan | AC8 |
| 17 | element enumeration, exactly one same-origin request, off-origin source scan | AC9 |
| 18 | keyboard operation, label from `t()`, focus in all three of D7's states | AC10 |
| 19 | a 20-character non-numeric code reaches the transport verbatim | AC11 |
| 20 | ten distinctive codes in the `200` body: none rendered, none stored, **and `confirmed` reached** | AC12 |
| 21 | key-set equality + per-state key rendering; `TotpCodeField` exported and two-element; `features/mfa/` renders no element; T68-T72 cited by name and present in `tasks.md`; no password field; no `.../recovery-codes` call | AC13, AC14, AC16 |

Plus: **AC15** is asserted inside case 1 and case 20's render, not as a separate case.

## 8 · Risks carried into Phase 5

1. **D1's premise rests on a measurement taken on 2026-10-31, not on a fresh one.** Docker is down in this
   session (`docker ps` → *"check if the daemon is running"*), so the two 401 shapes cannot be re-measured
   against the live service now. The evidence is strong — T31 recorded the exact header against
   `GET /accounts/me` on auth-service specifically, and `SecurityChainsConfig:88` shows no custom entry point
   — but it is **recorded, not re-run**. Named here as the one claim in this freeze that a reader should
   re-verify if the stack comes back up, exactly as T66 named physical scannability.
2. **The design-system suite's eight sites are a count, and counts in that file have been wrong before**
   (`:496`). Phase 5 derives them by grep, never from this table.
3. **Case 11 is the only case that measures D1's second term.** If it is weak, D1 and the mechanism it
   replaced are indistinguishable and the whole §1 argument goes unmeasured — the T66 lesson that a
   green row can leave its own criterion untested.
4. **The `confirming` guard and the boundary's single-flight are different mechanisms** with the same
   symptom. Case 15 must prove the *screen* refused the second submit, not that the boundary coalesced it.

## 9 · Open questions

- **OQ-T67-1 — the `api/` reach.** **CLOSED, resolved in favour of proceeding.** AC3 and AC4 cannot be met
  inside `features/mfa/` without violating `agents.md:64`; R11 clause 2 is false if a wrong code ends the
  session; so the change belongs in `api/` and is held to D1.
- **OQ-T67-2 — one screen or two.** **CLOSED:** one. `MfaEnrollmentScreen`, per L14 and because a failed
  confirm mutates nothing server-side.
- **OQ-T67-3 — a second `auth.yaml` amendment.** **CLOSED as not needed.** D5's single line needs no
  problem type. Owner permission for T56's amendment is not relied on.
- **Carried, not fixed — `design.md` contradicts itself about this task's endpoint.** L5 (`:29-30`) says
  `.../confirm` is built and in `auth.yaml`; §4c (`:127-130`) lists it under *"Not present in `auth.yaml`
  (do NOT invent)"* and says *"T19 is not built. Blocked on Q1."* `Q1` is struck through as resolved
  (`package.md:333-339`) and `auth.yaml:225` declares the path. R11 still ends *"Blocked on Q1"*
  (`requirements.md:36`); `design.md:207` still annotates `mfa/` with `Q1`. **`spec/` is never modified** —
  logged for the owner, four locations.

**STATUS: FROZEN.** No code written in this phase.
