<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T71 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T71 — Disable needs password and code |
| **Verifies** | `disableMfaRequiresPasswordAndCode` |
| **Consumes** | `artifacts/00-repository-understanding.md` |

**The spec answers the question Phase 0 expected to be a design decision.** Where the disable surface
lives is **settled by L14 and L5, not chosen** — §2.1. Phase 0's other finding stands: R12's precondition
is still not observable (§7.1).

---

## 1 · Business rules

| ID | |
|---|---|
| **R12** | *WHEN an authenticated user with confirmed TOTP asks to disable MFA, THEN the SPA SHALL require the current password and a valid TOTP code before calling the disable operation.* (`requirements.md:37-38`; backend R28) |

**Two obligations, and the second is the one with teeth.** "Require … **before calling** the disable
operation" is a claim about the *client*: the SPA must not send the request until it holds both values.
That is a thing a test can observe without a server — **no request leaves on an incomplete form** — and
it is what `disableMfaRequiresPasswordAndCode` is named for.

Carried context, not T71's to re-verify: **R11 is closed** (T66–T70), so a confirmed enrollment is
reachable; **R13** (regenerate) is T72's.

## 2 · Locked decisions that constrain this task

| ID | constraint on T71 |
|---|---|
| **L14** | **the route set is verbatim in §4c and `/app/account/mfa` is the only MFA path.** A new public route or capability link **requires an ADR** |
| **L5** | *"The SPA's own wizard still covers only voluntary enrollment **and management** of an already-authenticated user"* — management is the same wizard's job |
| **L6** | generated client only (`libs/ts/api-client`); the notification stream is the sole exception, and not this task's |
| **L11** | WCAG AA, keyboard operation, managed focus across MFA steps, **live regions for async results**, catalogue-only strings |
| **L3** | tokens in memory only — and by extension no credential of any kind is written to storage |
| **L16** | the `sessionStorage` carve-out is closed and exhaustive; **a password and a TOTP code are not on it** |
| **L2** | interactive login is SAS-hosted. The password and TOTP steps T71 renders are **account management**, not a login step — the resemblance is superficial and must not become a second login screen |
| **L9** | single origin; no per-service URLs |

### 2.1 · Where the disable surface lives is settled, not chosen

`design.md:140` lists the authenticated routes **verbatim** under L14: `/app/home`, `/app/account`,
`/app/account/sessions`, **`/app/account/mfa`**, `/app/api-keys`, `/app/admin`, `/app/invoices`,
`/app/payments`, `/app/notifications`. **There is no disable route, and `design.md:207` describes the
`mfa/` folder as "voluntary enrollment, management".**

So disable belongs **on the existing `/app/account/mfa` screen** — `MfaEnrollmentScreen.tsx`, already
routed at `MFA_PATH`. A new route would need an ADR that nothing in this task justifies. **Phase 2 should
treat the location as fixed and spend its design effort on the screen's state model instead**, which is
where the real difficulty is (§7.1).

## 3 · Files involved

| existing, to extend | |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | the host screen |
| `api/client.ts` | `AUTH_FINAL_401_OPERATIONS` — §5 |
| `i18n/catalogue.ts` | the new keys |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`, `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | permitted-copy tables gain rows for the new keys |
| the four MFA suites | their scope scans forbid `/\bdisable\b/i` and `/currentPassword/` and `/PasswordField/` on this screen — **T70's AC12 union must be re-stated**, §6.3 |

| new | |
|---|---|
| `features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | the named suite |

**No new primitive.** `PasswordField` (T43) and `TotpCodeField` (T67) exist and fit.

## 4 · Dependencies

| | |
|---|---|
| **operation** | `DELETE /accounts/me/mfa/totp` → `disableMfaTotp`, `security: [bearerAuth]`, body **required**, **only `204` declared** (`auth.yaml:212-220`) |
| **schema** | `PasswordAndTotpRequest` — `required: [currentPassword, code]`, `maxLength` 128 / 20 (`auth.yaml:781`) |
| **client** | `libs/ts/api-client` `src/generated/auth.ts` already types it; `parseAs: 'stream'` is required by `generatedClientCallsDoNotParseBodiesTheyNeverRead` for a 204 |
| **primitives** | `PasswordField`, `TotpCodeField`, `Form`, `SubmitButton`, `StatusRegion`, `Heading`, `Text` |
| **config keys** | none |

## 5 · The one change outside the screen

`DELETE /accounts/me/mfa/totp` must be added to **`AUTH_FINAL_401_OPERATIONS`** (`api/client.ts:36`),
making it the **second entry and the first non-POST**. `isFinal401` keys on
`` `${request.method} ${schemaPath}` `` and the absence of `www-authenticate`
(`sessionBoundary.ts:122-124`).

**The requirement implies it.** R12 has the client send a password and a code *in the body*; a 401 then
means **that credential was rejected**, not that the session ended. Without the entry, the session
boundary renews and re-sends, and on the second 401 reports the session over — so **a mistyped digit
signs the visitor out and tells them something false**, which is precisely the failure T67's D1 exists to
prevent. Phase 2 must decide it explicitly; it is not a silent consequence.

## 6 · Acceptance criteria

All map to **R12** unless noted.

| AC | |
|---|---|
| **AC1** | the screen offers a way to disable MFA, labelled from the catalogue, with both fields present |
| **AC2** | **no request is sent while either field is empty** — the central claim; asserted on an empty form, password-only, and code-only |
| **AC3** | with both present, exactly one `DELETE /accounts/me/mfa/totp` is sent, carrying `currentPassword` and `code` and nothing else |
| **AC4** | a 204 reports success in the live region (L11) and the screen no longer offers to disable |
| **AC5** | a rejection (400/401) reports failure, **keeps the form usable**, and does not claim the session ended (§5) |
| **AC6** | **neither value is persisted** anywhere — `localStorage`, `sessionStorage`, the DOM after success — and neither appears in a URL (L3, L16) |
| **AC7** | the 401 is **final**: no renewal is attempted and the visitor is not signed out (§5) |
| **AC8** | keyboard-operable, managed focus, the outcome in a live region (L11) |
| **AC9** | every string comes from the catalogue; no primitive carries copy (L11, rule 3) |
| **AC10** | **no new route** (L14): the surface is on `/app/account/mfa` |
| **AC11** | T70's scope-table union is re-stated so the predecessor scans do not forbid what T71 now legitimately contains (§6.3) |
| **AC12** | the limits are written down: what the client can and cannot know about enrollment (§7.1) |

### 6.3 · The predecessor scans will reject this task's own code

T70's AC12 states the union of needles the four MFA suites forbid on `MfaEnrollmentScreen.tsx`, and
**`disable`, `currentPassword` and `PasswordField` are in it — named as T71's** (`LATER_TASKS[0]`). So
T71 must move its own three needles out of the union and leave the rest intact. This is the mechanism
T70 built for exactly this moment; it should be *used*, not worked around.

## 6.4 · The suite that enforces L2 is built to flag exactly T71's shape

`auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` scans production for
**credential-shaped code** and budgets every permitted hit per `file|what` with an exact count. Its
`CREDENTIAL_SOURCE_PATTERNS` treat **a password input**, **an `autoComplete="one-time-code"` input**, **a
password autofill hint** (`/current-password|new-password/`) and **a `<form>` element** as tells — and
T71's form is a password and a one-time code on one submit, which is what a login challenge looks like.

**Measured, three of the four stay quiet, and the design system is why.** The screen will spell
`<PasswordField>` and `<TotpCodeField>`, not `type="password"` or `one-time-code` — those attributes are
set **inside** the primitives under rule 2, and both already hold their own permitted rows. The one new
hit is **a second `<Form>`** on `MfaEnrollmentScreen.tsx`, whose row is `count: 1` today (T67's confirm
form), so it must become 2 **with a reason** — or the disable form must reuse the existing one.

**And the table's header sentence becomes false.** It reads:

> *"So the SPA collects a password exactly once, to create an account, and never to authenticate one.
> That distinction is the whole content of this table."*

**T71 collects a password to re-authenticate a management action.** L2 still holds — *interactive login*
remains SAS-hosted, and R12 requires this password in its own words — but the sentence that draws the
line must be rewritten rather than worked around, exactly as T66's closed suite had to be. That is a
required edit to a closed suite, and Phase 3 should word the new distinction.

## 6.5 · Correction: `PasswordField` sets no `autoComplete`

Measured: **the primitive has no `autoComplete` at all.** `TotpCodeField` sets
`autoComplete="one-time-code"` inside itself (T67), and the asymmetry is undocumented. The header's
nearby phrase — *"kept out of autofill heuristics for ordinary text"* — is about `type="password"`
masking, not about an autofill hint.

**So `ChangePasswordScreen` ships today with no autofill hints either**, and T71 doing nothing is
consistent with that precedent. It is also what keeps §6.4's fourth pattern quiet: adding
`autoComplete="current-password"` would create a **new** credential hit needing a new row. **Recorded as
a pre-existing, wider gap, not T71's to close** — and the earlier claim in this phase's dependency notes,
that the primitive "already sets `autoComplete` inside itself", was wrong.

## 7 · Open questions

### 7.1 · OQ-T71-1 — the client cannot evaluate R12's precondition

*"an authenticated user **with confirmed TOTP**"* is not observable: `AccountResponse` has no MFA field,
`amr`/`acr` describe **this login** rather than the enrollment (so `otp` present implies enrolled while
absent implies nothing), nothing in the SPA reads either claim, and the only positive signal is a **409
from a write operation used as a probe**.

**This is not a blocker for the task's central claim.** AC2 — no request until both values are present —
is testable regardless. It *is* a blocker for one sub-question: **whether the disable form is offered
unconditionally or conditionally**, which changes observable behaviour. Three readings are open and
Phase 2/3 must pick one and say why. `package.md` §11 carries no question on this; it is new.

### 7.2 · OQ-T71-2 — bounding `currentPassword` client-side

`maxLength: 128` is, per `OQ-T55-6`, *"the SERVER's policy ceiling … documentation, not the enforcement"*.
`features/account/passwordLength.ts` is the precedent. Phase 2 decides; not a blocker.

### 7.3 · Carried, not T71's

**T67's `F6`** — `WWW-Authenticate` is not CORS-safelisted, and §5 doubles the surface resting on it;
five reviews have carried it. **Five stale `spec/` markers**, including `requirements.md:38` saying R12 is
*"Blocked on Q1"* and `design.md:126-128` saying this very endpoint is *"Not present in `auth.yaml` (do
NOT invent)"* — Q1 closed 2026-10-08 and the operation is declared. `spec/` is not editable.

## 8 · Tests required

**Named (`package.md` §8):** `disableMfaRequiresPasswordAndCode`.

**Boundary cases the ACs imply:** empty form, password-only, code-only (AC2); whitespace-only in either;
the 204 path; 400 and 401 paths; the 401-is-final claim with and without a `www-authenticate` header
(§5); a remount after success; storage and URL absence (AC6); keyboard and focus (AC8); no new route
(AC10); the union re-statement in both directions (AC11).

**Phase 1 complete.**
