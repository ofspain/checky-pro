<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T72 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T72 — Regenerate shows once (R13) |
| **Produces** | `artifacts/00-repository-understanding.md` |
| **Verification** | `regenerateRecoveryCodesShowsOnce` |

> **Regenerate shows once.** Regenerated recovery codes show exactly once. Verifies
> `regenerateRecoveryCodesShowsOnce`. Cites R13.

**No code written. No design proposed.** This phase is what already exists.

## 1 · Read this first: the spec will tell T72 not to build T72

`spec/frontend/design.md:127-129`, under the heading **"Not present in `auth.yaml` (do NOT invent; each
blocks what it names)"**, names `accounts/me/mfa/recovery-codes` — **this task's endpoint** — and says
*"T19 is not built. Blocked on Q1."*

All three claims are false, measured in T71's Phase 12:

- `contracts/api/auth.yaml` declares `/accounts/me/mfa/recovery-codes` with `post`, `security: [bearerAuth]`,
  a required `PasswordAndTotpRequest` body and a `200` returning `RecoveryCodesResponse`;
- Q1 is **closed** — `package.md:333-339`, *"Resolved (2026-10-08): T19 is built, all 14 phases."*;
- the backend method exists and is documented (§3).

`requirements.md:40` also still says R13 is **"Blocked on Q1."**

**`spec/**` is the owner's and is not edited here.** The markers are carried; this task proceeds against
the contract and the built backend, which is what T66–T71 did.

## 2 · The architecture this task sits in

A React 19 SPA, `/app` basename, memory/browser router, Tailwind 4, i18next, Vitest + jsdom. No
persistence of its own and no events — the layers are:

| Layer | Rule |
|---|---|
| `app/ui/**` | design-system primitives; the only place an `<input>`, `<form>` or utility class may be spelled |
| `app/routes.tsx` | the route set, listed verbatim in `design.md` §4c; a new path needs an ADR (L14) |
| `features/**` | screens; render through primitives only, copy from the catalogue only (rule 3) |
| `api/**` | `createAuthApi` over the generated `libs/ts/api-client`; `sessionBoundary` owns renewal and the final-401 rule |
| `i18n/catalogue.ts` | every user-facing string |

Security posture relevant here: the tab holds the access token in memory only; `sessionStorage` has a
four-item carve-out (L16) that excludes credentials and secrets twice over; interactive login is
SAS-hosted (L2), so a password collected in the SPA is either account creation (R1) or
**re-authentication of an already-authenticated action** (R16, R12 — and now R13).

## 3 · The backend, read rather than assumed

`services/auth/.../mfa/MfaService.regenerateRecoveryCodes` is `@Transactional` and checks **in this
order**:

1. **password** → `MfaCurrentPasswordMismatchException`, and *mutates nothing*;
2. **confirmed enrollment** → `MfaNotEnrolledException`, and *mutates nothing*;
3. **TOTP code** → `InvalidTotpCodeException`, and *mutates nothing*;
4. success → deletes **every** existing code, generates 10 new ones, stores only
   `Hashing.sha256(rawCode)`, returns the raw codes — *"their only appearance in plaintext"*.

`MfaExceptionHandler` maps them, and this is the authoritative table for both T71's path and T72's:

| Exception | Status | `type` | `title` |
|---|---|---|---|
| `MfaCurrentPasswordMismatchException` | **400** | `…/problems/current-password-mismatch` | "Current password is incorrect" |
| `MfaNotEnrolledException` | **404** | `…/problems/mfa-not-enrolled` | "MFA is not enrolled" |
| `InvalidTotpCodeException` | **401** | `…/problems/mfa-invalid-code` | "TOTP code is invalid" |
| `MfaAlreadyEnrolledException` | **409** | `…/problems/mfa-already-enrolled` | "MFA is already enrolled" |

Two consequences worth having in writing before any design:

- **The ordering is password-first.** On an unenrolled account with a wrong password the answer is **400**,
  not 404. So a 404 is only reachable when the password was *right*, which is also why it carries no
  enumeration concern: the caller is already authenticated as this account.
- **The contract declares only the `200`.** The 400/401/404 are real, mapped and reachable, and are
  documented nowhere in `auth.yaml`. T71 hit the same gap for `DELETE` and resolved it by measuring against
  the running stack in its Phase 4. **The `infra/local` stack is up** (all eight containers, 37 hours), so
  T72 can measure rather than infer — and should, because `RecoveryCodesResponse` has no `minItems`/
  `maxItems` and "10" appears only in prose and in `RECOVERY_CODE_COUNT`.

## 4 · What already exists on the frontend that T72 touches

Everything R13 asks to *show* is already built. R13's own words are **"show the new set exactly once, as in
R11"**, and R11 was delivered across five tasks:

| Built by | What it gave `MfaEnrollmentScreen.tsx` |
|---|---|
| T66 | the begin call, provisioning URI, QR |
| T67 | the confirm step, a live code, focus rules |
| T68 | the codes shown **exactly once**, the warning, no second fetch |
| T69 | **nothing persisted** — no storage, no URL, no DOM residue |
| T70 | the **acknowledgement gate** — a checkbox that governs the way onward, reversibly |
| T71 | the 409-as-enrolled probe, the **password + code pair**, the ref guard, the final-401 declaration |

So T72 is mostly **re-entry into existing machinery**, not new machinery. The state it meets:

```
status: 'submitting'|'ready'|'confirming'|'confirmed'|'failure'|'offering'|'disabling'|'disabled'
recoveryCodes: readonly string[]      acknowledged: boolean
copyOutcome: 'untried'|'copied'|'failed'
disablePassword / disableCode / disableRejection    removing: ref
```

The codes, warning, list, copy control and gate all render under `status === 'confirmed'` (line 557), and
`codesMissing` is **derived**, not stored (D4).

**The structural question this creates — not answered here, it is Phase 2/3's:** the display is keyed to
`'confirmed'`, which means "you just enrolled". A regenerated set is the same display reached from a
different cause, and `acknowledged` / `copyOutcome` are already `true`/`'copied'` from the first set. I do
not know yet whether that is a new status, a reset, or a different keying; **I do know that getting it wrong
re-shows a gate the visitor already passed, or shows a passed gate over new codes.**

T71 also leaves a concrete asset: the credential pair, its trimming asymmetry (code trimmed, password not),
the local-refusal arm, and `AUTH_FINAL_401_OPERATIONS`. **This endpoint's 401 needs the same declaration**
— it carries a credential in its body, so without an entry the boundary renews, re-sends, and ends the
tab's session over a mistyped digit.

## 5 · Established patterns to follow

| Pattern | Where it is settled |
|---|---|
| One flat `status` union plus `failureContext`; no parallel status | `MfaEnrollmentScreen.tsx` header; `ChangePasswordScreen` settled it |
| One `<Form>` spelling per screen, `onSubmit` switched | T71 AC14; the L2 credential budget counts spellings case-insensitively |
| Conditions **outside** `t()` | catalogue-usage scans only see literal `t('key')` |
| `parseAs: 'stream'` when no body is read — but **T72 reads one** | `generatedClientCallsDoNotParseBodiesTheyNeverRead` |
| A ref, not a render value, for one-request-per-action | T71's `removing`; `confirm` still has the old hole (T67's) |
| Credentials: never stored, never in a URL, cleared on success | T69, T71 AC6 |
| Predecessor scope scans, stated as a union in one place | T70 AC12, re-stated by T71 AC11 |

## 6 · Testing conventions

Vitest + jsdom, no Testcontainers and no fixed `Clock` on this side. Per-task conventions that are not
optional here:

- **One named suite per task**, `features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx`, mounting the
  **real route table** at an `/app` location so no case passes on an unreachable screen.
- **A driver that asserts what rendered** before any negative claim — T69 proved negative claims pass
  vacuously otherwise, and the guard itself must be source-pinned (a canary row).
- **A mutation harness** (`07-mutation-harness.py`, this would be the 36th copy) with every anchor derived
  by `grep` and `preflight()` asserting exactly one match, plus **a per-case audit**: T71 scored 41/41 and
  the audit still found eight untargeted cases, then 51/51 and found one more.
- **Scans that assert what code *does* strip comments; scans that assert what documentation *says* must
  not.** T71 Phase 10 learned the second half the hard way.
- The harness reverts with `git checkout` over `frontend/src` — **commit tests first, never commit while it
  runs**, and check for a leftover mutant if a run is killed.

## 7 · Known gaps and unknowns

| | |
|---|---|
| **Where the regenerate affordance lives** | I do not know. R13 says "asks to regenerate" and names no surface. The MFA route is the only plausible home, and T71 already decided the analogous question by offering on arrival (`OQ-T71-5`). |
| **How the display is re-entered** | I do not know — §4. |
| **Whether the gate re-arms** | I do not know. R13 says "as in R11", and R11's final clause is the explicit acknowledgement, so a regenerated set presumably needs its own. Phase 2/3. |
| **The 400/401/404 shapes on this path** | Mapped in source (§3) but **undocumented in `auth.yaml`** and unmeasured over HTTP. The stack is up; measure in Phase 4. |
| **`recoveryCodes` has no `minItems`/`maxItems`** | Carried from T68. The client must not assume ten. |
| **`FU-T71-1` — a 404 on the disable path is told to "try again"** | **Found while reading for this phase.** `MfaNotEnrolledException` → 404 applies to `DELETE /accounts/me/mfa/totp` too (the handler's own Javadoc says so). T71 maps every undeclared status to `'unknown'` → *"Two-factor authentication could not be turned off. Please try again."* For a 404 that advice can never work — the enrollment is already gone. Reachable when it is removed in another tab between the 409 probe and the submit. **Also: T71's suite labels its 404 case "a 404, which no measurement produced", and that label is now falsified** — the mapping produces one for this path. Neither is T72's to fix; recorded for the owner. |
| **The two spec markers** | §1. Carried by seven reviews now. |

**Nothing designed, nothing extracted. Ready for Phase 1.**
