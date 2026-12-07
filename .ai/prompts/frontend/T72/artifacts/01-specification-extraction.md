<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T72 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |
| **Verification** | `regenerateRecoveryCodesShowsOnce` (`package.md:117` → R13) |

## 0 · The blocker is resolved, and the authoritative file says so

Phase 0 recorded that `design.md:127-129` names this task's endpoint under *"do NOT invent … T19 is not
built. Blocked on Q1."* **`agents.md` — which this task's prompt header calls authoritative — says the
opposite, in its own words** (`:50-52`):

> The SPA's own enrollment wizard covers voluntary enrollment **and management** by an already-authenticated
> user. **The self-service enrollment endpoints (auth T19) are now built** — `POST .../totp`,
> `.../confirm`, `DELETE .../totp`, `POST .../recovery-codes`, all documented in `auth.yaml`.

So the contradiction is internal to the spec package and resolved by its own precedence rule: `agents.md`
is authoritative, it names this endpoint as built and documented, and `design.md`'s block plus
`requirements.md:40`'s *"Blocked on Q1"* are the stale half. **T72 is not blocked.**

That same sentence also settles a question Phase 0 listed as unknown: **the wizard is the management
surface**, explicitly, "and management by an already-authenticated user". The regenerate affordance belongs
on `/app/account/mfa`, not a new route.

## 1 · Business rules

| ID | Rule, one sentence |
|---|---|
| **R13** | WHEN an authenticated user asks to regenerate recovery codes, THEN the SPA SHALL show the new set **exactly once, as in R11**. |
| **R11** (referenced, not re-implemented) | Supplies the meaning of "as in R11": show the codes exactly once, **with an explicit acknowledgement**, and **do not store them afterwards**. |
| **R12** (adjacent) | Establishes the password + live-code pair for a management action on an enrolled account; the contract requires the same `PasswordAndTotpRequest` body here. |

**"As in R11" is the whole of R13's display requirement**, and it imports three clauses rather than one:
exactly once, an explicit acknowledgement, and no storage afterwards. Those were delivered by T68, T70 and
T69 respectively. R13 adds a fourth thing that R11 never had: **a second set arriving over a first.**

## 2 · Locked decisions that constrain this task

| ID | Constraint as it applies here |
|---|---|
| **L2** | Interactive login is SAS-hosted. The password collected here re-authenticates a management action on an already-authenticated account; it is not a login. The credential budget's header (corrected in T71 Phase 9) already names R12 and R16 as the re-authentication cases — **R13 will be the third**. |
| **L3** | Tokens in memory only. |
| **L6** | Generated client only — `createAuthApi(...).POST('/accounts/me/mfa/recovery-codes', …)`. No hand-written `fetch`. |
| **L11** | Accessibility and i18n on every screen: WCAG AA, keyboard operation, managed focus. The new set must be **announced**, not merely rendered (T70's lesson). |
| **L14** | The route set is listed verbatim in §4c. `/app/account/mfa` is there; **a regenerate route is not, and adding one needs an ADR.** §0 says the wizard is the management surface, so no new route. |
| **L16** | The sessionStorage carve-out is `state`/`nonce`/`code_verifier`/return target plus non-sensitive form input, and "this list is the entire carve-out". **Ten recovery codes and a password are in neither bucket.** |
| **L5** | MFA-first for MERCHANT/ADMIN. Relevant only as context: an account regenerating codes is by definition enrolled. |
| **L13** | Confirmed stack — no new dependency for this task. |

`agents.md` standing rules apply in full and are not restated here.

## 3 · Files involved

**Existing, to extend:**

| File | Why |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | the management surface; holds the codes display, the gate, the credential pair |
| `i18n/catalogue.ts` | new `mfa.*` keys |
| `api/client.ts` | `AUTH_FINAL_401_OPERATIONS` needs `'POST /accounts/me/mfa/recovery-codes'` — it carries a credential in its body, so its 401 is a verdict on that credential, not on the session |

**Existing, to read and narrow (predecessor scope scans):**
`enrollmentBeginShowsProvisioningUriAndQr`, `enrollmentConfirmRequiresLiveCode`,
`voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`, `recoveryCodesNeverPersistedClientSide`,
`recoveryCodesRequireAcknowledgement`, `disableMfaRequiresPasswordAndCode` — **all six forbid
`/regenerate/i` and/or `/recovery-codes/` on this screen today.** T70's union states the rule in one place
and T71's AC11 re-states it; T72 is the task those needles were waiting for, so they come out and the union
is re-stated again. Also `loginChallengeRunsInsideSasFlowAndResumesAtCallback` (credential budget and copy
budget) and `screensRenderThroughDesignSystemPrimitivesOnly` (catalogue key-set pin).

**New:**

| File | Why |
|---|---|
| `features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | the named suite |

## 4 · Dependencies

| | |
|---|---|
| **Endpoint** | `POST /accounts/me/mfa/recovery-codes`, `security: [bearerAuth]`, body **required** |
| **Request** | `PasswordAndTotpRequest` — `currentPassword` (≤128), `code` (≤20), both required |
| **Response** | `200` `RecoveryCodesResponse` — `recoveryCodes: string[]`, required, **no `minItems`/`maxItems`** |
| **Failures (mapped in source, undocumented in `auth.yaml`)** | **400** `current-password-mismatch`, **404** `mfa-not-enrolled`, **401** `mfa-invalid-code` — checked in that order, each mutating nothing |
| **Client** | `createAuthApi`, `tabSessionBoundary(navigate)`, `AUTH_FINAL_401_OPERATIONS`, `isFinal401` |
| **Primitives** | `PasswordField`, `TotpCodeField`, `Form`, `SubmitButton`, `ActionButton`, `Checkbox`, `RecoveryCodeList`, `StatusRegion`, `Text`, `Heading`, `TextLink` — all exist; **none need changing** |
| **Config** | none |

**This call reads a body**, so unlike T71's `DELETE` it is **not** a `parseAs: 'stream'` call and must be
declared accordingly to `generatedClientCallsDoNotParseBodiesTheyNeverRead`.

## 5 · Acceptance criteria

All trace to **R13**, with the clause of R11 each one imports named.

| # | Criterion | Clause |
|---|---|---|
| AC1 | An enrolled visitor is offered regeneration on the MFA route; an unenrolled one is not. | R13 "asks to regenerate" |
| AC2 | **No request leaves without both the current password and a non-blank code.** | R12's shape, required by the contract body |
| AC3 | Exactly one `POST /accounts/me/mfa/recovery-codes` per action, body exactly `{currentPassword, code}`. | R13 |
| AC4 | The 200's codes are shown, **all of them, exactly once**, and never re-fetched. | R11 "exactly once" |
| AC5 | **The new set replaces the old set in the display** — no visitor ever sees two sets, and no code from the first set survives the second. | R13's own novelty |
| AC6 | **The acknowledgement gate re-arms for the new set**: a gate passed for the first set does not carry over. | R11 "explicit acknowledgement" |
| AC7 | Nothing is persisted — no storage write, nothing in the URL, nothing left in the DOM or state afterwards. | R11 "SHALL NOT store them afterwards" |
| AC8 | 400 → the password was wrong; 401 → the code was wrong; **404 → MFA is not enrolled, which is not "try again"**; transport failure → nothing changed. In every failure case **the existing codes display is untouched**, because the server mutated nothing. | R13 + the measured mapping |
| AC9 | `POST /accounts/me/mfa/recovery-codes` is declared final-401, and both halves of `isFinal401` hold. | L3/L18, R13 |
| AC10 | Focus and announcement: the new set is announced in the live region; focus is managed; the refused field is focused on rejection. | L11 |
| AC11 | All copy from the catalogue; no new route. | Rule 3, L14 |
| AC12 | The six predecessor scans no longer forbid what R13 requires, T70's union is re-stated, and **nothing beyond T72 is reached into** (there is no T73 on this screen — so the union's forward half becomes a claim that the screen reaches no *further* MFA endpoint). | T70 AC12 / T71 AC11 |
| AC13 | The limits are written in the suite header: what the client cannot know, and why "exactly once" is a claim about the client rather than the server. | project convention |
| AC14 | One `<Form>` spelling in the screen; the credential budget still permits one; its reason names R11 clause 2, R12 **and R13**. | L2 budget |

## 6 · Tests required

**Named:** `regenerateRecoveryCodesShowsOnce` → `features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx`.

**Boundary cases the criteria imply:**

- the first set and the second set, with **disjoint fixtures**, so AC5 can prove replacement rather than
  mere presence — a shared fixture would make "the new set is shown" and "the old set is gone" the same
  assertion;
- a response with **fewer than ten** codes, and with **zero** — `recoveryCodesResponse` constrains neither,
  and T68's `codesMissing` branch already exists for the empty case;
- each of 400 / 401 / 404 / transport failure, each asserting **the previous display survived**;
- the gate's state across a regeneration, in both directions;
- a double submit;
- whitespace-only code (refused locally) and whitespace-only password (sent — T71's measured asymmetry).

## 7 · Open questions

| # | Question | Status |
|---|---|---|
| **OQ-T72-1** | **Where in the screen does the regenerate affordance sit, and what state does it occupy?** The codes display is keyed to `status === 'confirmed'`, which means "you just enrolled". A regenerated set is the same display from a different cause. | **Genuine design question — Phase 2/3.** Not a blocker: the surface is settled (§0). |
| **OQ-T72-2** | **Does the acknowledgement gate re-arm, and does the copy outcome?** `acknowledged` and `copyOutcome` are already `true`/`'copied'` after a first set. AC6 says the gate re-arms; whether `copyOutcome` resets is the same question for a smaller thing. | **Phase 2/3.** |
| **OQ-T72-3** | The 400/401/404 shapes are mapped in source but **documented nowhere in `auth.yaml`**, and `recoveryCodes` has no `minItems`/`maxItems`. | **Measure in Phase 4** — the `infra/local` stack is up. Not a blocker; T71 set the precedent. |
| — | `package.md` §11 Q1 | **Closed 2026-10-08.** The three "Blocked on Q1" markers on R11–R13 and `design.md:127-129` are stale, contradicted by `agents.md`. Owner's sweep; seven reviews now. |

**Nothing designed. Ready for Phase 2.**
