<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T71 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Status** | brief — Phase 3 challenges it, Phase 4 freezes it |

## Task

**T71 — Disable needs password and code.** Verifies `disableMfaRequiresPasswordAndCode`. Cites **R12**.

## Purpose

Let an authenticated visitor turn TOTP MFA off, and **require the current password and a valid TOTP code
before the request is sent.** R12's obligation is on the client: *"require … **before calling** the
disable operation"*. The point is not that the server will refuse an incomplete request — it will — but
that **this SPA does not send one**, so a half-filled form cannot spend an attempt or produce a failure
the visitor has to interpret.

## Scope

**In:** a disable surface on the existing `/app/account/mfa` screen; both fields; the guarded submit;
`DELETE /accounts/me/mfa/totp` through the generated client; the 204, 400 and 401 outcomes; the
`AUTH_FINAL_401_OPERATIONS` entry; catalogue keys; the named suite; re-statement of T70's scope-table
union.

**Out:** regenerating recovery codes (T72, R13); any change to enrollment (T66–T70); a new route (L14);
reading or displaying whether MFA is enrolled beyond what §Open Questions settles; the login-time
password and TOTP steps (**L2 — SAS-hosted, not this SPA's**); `spec/`; `contracts/`; `FU-T43-2`'s
transport duplication; T67's `F6`.

## Business Rules

| ID | |
|---|---|
| **R12** | an authenticated user with confirmed TOTP disabling MFA requires the current password and a valid TOTP code **before** the disable operation is called. |

## Locked Decisions

| ID | |
|---|---|
| **L14** | route set verbatim in `design.md` §4c; `/app/account/mfa` is the only MFA path; a new route needs an ADR |
| **L5** | the SPA's wizard covers voluntary enrollment **and management** of an already-authenticated user |
| **L6** | generated client only |
| **L11** | WCAG AA, keyboard, managed focus across MFA steps, live regions for async results, catalogue-only strings |
| **L3** | tokens in memory only |
| **L16** | the `sessionStorage` carve-out is exhaustive — a password and a TOTP code are not on it |
| **L2** | interactive login is SAS-hosted; this surface is account management and must not become a second login screen |
| **L9** | single origin |

## Dependencies

| | |
|---|---|
| operation | `DELETE /accounts/me/mfa/totp` (`disableMfaTotp`), `security: [bearerAuth]`, body required, **only `204` declared** — `auth.yaml:212-220` |
| schema | `PasswordAndTotpRequest` — `required: [currentPassword, code]`, `maxLength` 128 / 20 — `auth.yaml:781` |
| client | `libs/ts/api-client` (already types the operation); `parseAs: 'stream'` for the 204 |
| primitives | `PasswordField`, `TotpCodeField`, `Form`, `SubmitButton`, `StatusRegion`, `Heading`, `Text` — **no new primitive** |
| session boundary | `isFinal401` — `api/sessionBoundary.ts:122-124` |

## Inputs

The visitor's **current password** (string, ≤128) and a **TOTP code** (string, ≤20), both typed into the
screen. The tab's access token, supplied by the session boundary. Nothing else.

## Outputs

`DELETE /accounts/me/mfa/totp` with `{ currentPassword, code }` as its only body fields. On **204**, a
success line in the live region. On **400 / 401**, a failure line, with the form still usable.

## State Changes

**None persisted.** Both values live in component state for the lifetime of the screen and are gone on
unmount. Nothing is written to `localStorage`, `sessionStorage`, IndexedDB, the URL, or the DOM after
success. Server-side the enrollment is destroyed — the client's own state does not record that.

## Files to Create

| | |
|---|---|
| `frontend/src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | the named suite |

## Files to Modify

| | |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | the disable surface |
| `api/client.ts` | `AUTH_FINAL_401_OPERATIONS` gains `'DELETE /accounts/me/mfa/totp'` |
| `i18n/catalogue.ts` | the new keys |
| `auth/loginChallengeRunsInsideSasFlow…` | permitted-copy rows, **a second `<Form>` on the credential budget**, and **the header sentence that says the SPA never collects a password to authenticate** — see Open Questions |
| `auth/sasRefusalForUnenrolled…` | permitted-copy rows |
| the four MFA suites | T70's union: move `disable`, `currentPassword`, `PasswordField` out; leave the rest |

## Files NOT to Modify

`spec/**` · `contracts/**` · `libs/ts/api-client/src/generated/**` (generated in CI) ·
`app/ui/**` (no new primitive, and no change to an existing one) · any screen other than
`MfaEnrollmentScreen.tsx` · `api/sessionBoundary.ts` (the mechanism is correct; only the operation set
changes).

## Acceptance Criteria

| AC | → | |
|---|---|---|
| **AC1** | R12 | the screen offers disabling, with a password field and a code field, all copy from the catalogue |
| **AC2** | R12 | **no request is sent while either value is missing** — empty, password-only, code-only, and whitespace-only in either |
| **AC3** | R12 | with both present, **exactly one** `DELETE /accounts/me/mfa/totp`, body exactly `{ currentPassword, code }` |
| **AC4** | R12, L11 | a 204 reports success **in the live region**, and the screen stops offering to disable |
| **AC5** | R12 | a 400 or 401 reports failure, keeps the form usable, and does **not** say the session ended |
| **AC6** | L3, L16 | neither value is persisted anywhere, appears in a URL, or survives in the DOM after success |
| **AC7** | R12 | the 401 is **final**: no renewal, no sign-out — and the suite proves the operation is in the set, not merely that the behaviour happened to hold |
| **AC8** | L11 | keyboard-operable; focus managed on the outcome |
| **AC9** | L11 | every string from the catalogue; no primitive carries copy |
| **AC10** | L14 | **no new route** |
| **AC11** | — | T70's union re-stated, in both directions |
| **AC12** | — | the limits are written down: what the client can and cannot know about enrollment |

## Required Tests

`disableMfaRequiresPasswordAndCode` — the named suite, plus the boundary cases AC2–AC7 imply: each
incomplete-form shape; whitespace-only; the 204; a 400; a 401 **with and without** a
`www-authenticate` header (the two halves of `isFinal401`); a remount after success; storage and URL
absence; keyboard and focus; no new route; the union in both directions. Plus a **mutation harness**
(`07-mutation-harness.py`) with a canary, and a **per-case audit** proving every case is targeted and
every negative assertion can fail.

## Constraints

| | |
|---|---|
| **security** | the password is the most sensitive value this SPA handles. It is never logged, stored, put in a URL, or left in the DOM. **`PasswordField` sets no `autoComplete`** (measured — `TotpCodeField` does; the asymmetry is undocumented), so `ChangePasswordScreen` ships without autofill hints today and T71 matches that precedent. Adding one would create a new credential hit needing a new row — a wider pre-existing gap, not this task's |
| **truthfulness** | a rejected credential must not be reported as a lost session (§AC5, AC7). This is the requirement's real risk, not the happy path |
| **module boundaries** | screens render no HTML elements (design-system rules 1–3); all backend calls through the generated client (L6); no hand-written `fetch` |
| **null handling** | the contract declares **only 204**; every other status, and a network failure, must be handled without `tsc`'s help |
| **performance / thread-safety** | not applicable beyond the single-flight renewal already in `sessionBoundary.ts`, which AC7 constrains rather than changes |
| **copy** | catalogue only, and the two cross-suite permitted-copy tables must be updated or they fail |

## Open Questions

**One blocker, and it is a sub-question rather than the task.**

**OQ-T71-1 — is the disable surface offered unconditionally?** R12 says *"an authenticated user **with
confirmed TOTP**"*, and **the client cannot evaluate that**: `AccountResponse` carries no MFA field,
`amr`/`acr` describe **this login** rather than the enrollment (so `otp` present implies enrolled while
absent implies nothing — a visitor who enrolled in this session carries `["pwd"]`), nothing in the SPA
reads either claim, and the only positive signal is a **409 from `POST …/totp`**, a write used as a probe.

Three readings, with different observable behaviour:

1. **offer it unconditionally** and let the server answer — honest about what the client knows, and the
   only option needing no new signal;
2. **probe** with the begin operation — a write used as a read, and T70 records that a second begin
   "answers 409 and the step it belonged to has rolled";
3. **add a field to `AccountResponse`** — correct, out of scope, and `contracts/` is not editable here.

**AC2 — the task's central claim — is testable under all three**, so this does not block the work; it
blocks only AC1's shape. Phase 3 should choose and argue.

**OQ-T71-3 — one form or two, and how the L2 line is reworded.** The suite that enforces L2 budgets
credential-shaped hits per file. `MfaEnrollmentScreen.tsx` is permitted **one** `<form>` today (T67's
confirm step), so a second form needs the count raised with a reason, or the disable fields must share
the existing one. Measured: the password and one-time-code patterns stay quiet either way, because both
attributes live inside their primitives under rule 2.

**The harder half is prose.** That table's header states *"the SPA collects a password exactly once, to
create an account, and never to authenticate one. That distinction is the whole content of this table."*
**T71 makes it false** — it collects a password to re-authenticate a management action. L2 is untouched
(interactive login stays SAS-hosted, and R12 asks for this password in its own words), but the sentence
drawing the line must be rewritten, as T66's closed suite had to be. Phase 3 should word it.

**OQ-T71-2 (not a blocker):** whether `currentPassword` is bounded client-side at 128.
`features/account/passwordLength.ts` is the precedent; `OQ-T55-6` records the bound as the server's
policy ceiling, *"documentation, not the enforcement"*.

**Phase 2 complete. Phase 3 is Kimi's.**
