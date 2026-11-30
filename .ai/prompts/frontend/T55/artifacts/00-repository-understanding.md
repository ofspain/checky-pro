<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T55 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T55 — Change password needs current · verifies `changePasswordRequiresCurrentPassword` · cites **R16** |

> **Change password needs current.** Change-password requires the current password first.

---

## 1 · This task is not the same kind as the last three

T52, T53 and T54 were **public, sessionless** screens. **T55 is the first authenticated account screen**, and
that changes three things at once: it needs a route that does not exist, a screen that does not exist, and —
the finding that matters — **the first authenticated HTTP call the SPA has ever made.**

## 2 · The headline: `createAuthApi` has **no production caller**

Measured today: every non-test reference to `createAuthApi` in `src/` is **its own definition or a comment**.
The same holds one layer down, and `auth/cleanReauth.ts:14` states it in its own words:

> *"**Nothing in production constructs the boundary today.** Every non-test reference to
> `createSessionBoundary` in `src/` is a doc comment: task 1 mounts 'an empty shell', tasks 5 and 6 built the
> boundary and the cross-tab renewal, and **no task in `tasks.md` wires them into the app**. … **three tasks
> of renewal machinery exist with no wiring to run in and no renewal to run** (OQ-T33-2)."*

**`POST /accounts/me/password` is a protected operation**, and `createPublicAuthApi`'s own comment forbids
this route out of it:

> *"It is **NOT** for protected operations. A caller that reaches a `security`-bearing path through this
> client sends it without a token and gets a 401 that nothing renews."*

**So T55 cannot be built without constructing the tab's `SessionBoundary` in production.** That is the task's
central question and it belongs to Phase 1/3, not to me here.

### What wiring one actually gets, today

`createSessionBoundary(tokens, onRenewalFailed, { timeoutMs })` — the parts exist and are tested:

| | |
|---|---|
| `tokens` | `auth/accessToken.ts` — the tab's session |
| `onRenewalFailed` | `auth/cleanReauth.ts` — *"this module is that hook's body"* |
| **`renew()`** | **`return Promise.reject(new Error(RENEWAL_NOT_BUILT))`** — *"Silent re-authentication is not built; this tab cannot renew its session."* |

So a boundary wired today is **coherent, not broken**: calls carry the bearer, a 401 triggers one failed
renewal, each waiting call gets its original 401, and `cleanReauth` runs once — which is R22's clean re-auth.
**It simply never renews.** That is a complete behaviour with a documented seam, not a half-feature, and it is
worth stating plainly because the alternative reading ("the boundary is broken, so defer") would block a task
the spec does not block.

## 3 · The route

`design.md` §4c declares the authenticated set verbatim, and **`/app/account` is on it**:

> *Authenticated: `/app/home`, **`/app/account`**, `/app/account/sessions`, `/app/account/mfa`, …*

| | |
|---|---|
| `/app/home` | exists (T174) |
| **`/app/account`** | **declared, not built** |
| **ADR needed?** | **No.** L14 requires an ADR for *"a new **public** route, or capability links"*. This is authenticated **and already listed** |

*(§4c labels the SPA set "PROPOSED paths, pending author confirmation (Q6)". The ten public paths have been
built verbatim from this list across T41–T54, so the authenticated half carries the same authority. Noted,
not assumed.)*

## 4 · The contract, and the backend's deliberate ordering

```yaml
/accounts/me/password:
  post: { operationId: changeOwnPassword, responses: { '204': Password changed } }
ChangePasswordRequest:
  required: [currentPassword, newPassword]   # both bare strings - no length bounds
```

**`204` is again the only declared response**, so T55 meets the same contract gap as **OQ-T53-5**.

`AccountService.changePassword`'s own comment records an ordering that is a **security** property, not style:

> *"Order is deliberate and fixed: account-status check, then current-password verification, then
> new-password policy validation … The status check runs before `passwordEncoder.matches` specifically to
> avoid calling it against a non-`ACTIVE` account's password hash (**a `DELETED` account's hash is `null`**).
> The policy check runs after the current-password check so a caller who doesn't even know their current
> password never triggers a breach-check network call."*

And **unlike every screen since T47, a specific error message here is correct**:

> *"`CurrentPasswordMismatchException` → 400 `CURRENT_PASSWORD_MISMATCH`, 'Current password is incorrect'.
> **Not enumeration-sensitive (R11) — the caller is already authenticated as this account.**"*

**L4's uniformity does not reach this screen.** Saying *"Current password is incorrect"* leaks nothing to
someone who already holds the account's token. That inverts the instinct the last eight tasks trained.

## 5 · Patterns to follow

`RegisterScreen` for a two-field form · T53's `PasswordField` + `Form` + `SubmitButton` · `parseAs: 'stream'`
on a `204` (T175) · catalogue provenance at **both** ends · the credential scan needs a `<Form>` row ·
**grep the numbers**, and note the **count** pins as well as the list pins — the OQ-T54-4 amendment was wrong
by one file because `passwordResetSuccess…` counts catalogue keys where another pin lists them.

## 6 · Known gaps and unknowns

| | |
|---|---|
| **Does T55 own the authenticated wiring?** | Its task text is one behavioural claim; the claim is unreachable without the boundary. **The task's real scope question** |
| **Does `/app/account` hold only change-password?** | §4c lists `/app/account/sessions` and `/app/account/mfa` separately, so `/app/account` is plausibly a hub. **I do not know** what else belongs on it; tasks 60–65 (sessions) are struck, and MFA is blocked on Q1 |
| **Is a signed-in token obtainable in a test?** | T42's shell and T36's `accessToken` suggest yes, but **I have not measured it** |
| **R17's breach copy** | tasks 56/57 — **not** T55's, though the same endpoint returns it |
| **Carried** | OQ-T53-5 · FU-T52-1 · **FU-T43-2 (sixth copy)** · OQ-T43-9 · FU-T49-1 · FU-T42-1 · **OQ-T33-2, which this task would partly close** |

---

**Phase 0 complete. Next is Phase 1 — Specification Extraction.**
