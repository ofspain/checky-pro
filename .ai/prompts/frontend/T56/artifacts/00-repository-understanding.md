<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T56 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Produces** | `artifacts/00-repository-understanding.md` |

**Task text (verbatim, `spec/frontend/tasks.md:105`):**
> **Breach rejection shows server copy.** A breach rejection shows the server's message as returned.
> Verifies `breachRejectionShowsServerMessageWithoutClientLookup`. Cites R17.

---

## 1 · The requirement

> **R17.** *WHEN the server rejects a new password for breach or policy, THEN the SPA SHALL display the
> server's message as returned. The SPA SHALL NOT perform a client-side breach lookup.* (backend R8, R9)

Two clauses. The second is **task 57**'s (`noClientSideBreachLookup`). This task owns the first.

## 2 · The server half is built, well-formed, and reachable

`PasswordPolicy.validate` (`services/auth/.../account/PasswordPolicy.java:45-72`) throws one
`PasswordPolicyViolationException` for **three** different reasons, each with its own message:

| Cause | Message |
|---|---|
| blank | `Password must not be blank` |
| length | `Password must be between <min> and <max> characters` |
| **breach** | **`Password has appeared in a known data breach`** |

`AccountExceptionHandler:63-70` maps it to:

- **`400`**, `application/problem+json`
- `type: VALIDATION_ERROR`
- `title: "Password does not meet policy requirements"` — fixed
- **`detail: e.getMessage()`** — the varying message

So "the server's message as returned" is the problem document's **`detail`**. A breach check that is
*unavailable* **fails open** (`validateNotBreached` catches `BreachCheckUnavailableException` and records a
`password.breach_check_failed` audit event), so there is no third outcome to render.

**Three call sites**, so three screens can produce this: `AccountService:87` (register), `:206` (reset),
`:244` (change password).

## 3 · BLOCKER — the contract declares no error responses at all

Measured across `contracts/api/auth.yaml`, all 26 paths:

```
grep -cE "'400'|problem\+json" contracts/api/auth.yaml   →   0
```

**Not one `400`. Not one `problem+json`.** `/accounts` declares only `202`,
`/accounts/me/password` only `204`.

So the generated client has **no typed access to `detail` on any endpoint**, and R17's clause 1 cannot be
satisfied through it. This is `OQ-T53-5` — raised at T53, confirmed by measurement at T55 — generalised
from one endpoint to the whole contract.

## 4 · BLOCKER — R17 contradicts a LOCKED rule

`spec/frontend/agents.md:66-67`, under **API access (LOCKED, `[ALL]`)**:

> *"Errors are RFC 9457 `application/problem+json`. **The UI maps problem types to copy and never shows
> stack traces or internal detail.**"*

R17 says display the server's message **as returned**. The locked rule says the UI **maps types to copy**
and never shows **detail** — and `detail` is the exact field carrying the message R17 wants shown.

The collision may be only verbal: the rule's *"stack traces or internal detail"* plainly targets
implementation leakage, and `Password has appeared in a known data breach` is deliberate user-facing copy
(NIST 800-63B recommends exactly this feedback). But the word `detail` names the field, and a LOCKED rule
is not mine to reinterpret.

## 5 · BLOCKER — R17 contradicts R15 on one of the three screens

`requirements.md:43-50`, R15's final sentence:

> *"On any failure it SHALL show the uniform failure of R4."*

R4 is *"one uniform failure message with a neutral resend action"*. A breach rejection **is** a failure of
the reset submission, so for `/app/reset`:

- **R15 → uniform, neutral, no reason.** This is what T54 shipped and measured: its suite asserts the
  failure *"names no reason for the failure, whatever the status"* against a hostile problem-document
  fixture.
- **R17 → show the server's message**, which names the reason.

Irreconcilable on that screen without the owner choosing.

## 6 · What the three screens do today

| Screen | Today | R17 status |
|---|---|---|
| `RegisterScreen` | on any failure, **back to idle with no message** (`:101`) — R2's identical acknowledgement | **unmet**, and no copy exists to carry it |
| `PasswordResetScreen` | uniform failure + reset-request link (T54, amended) | **conflicts with R15** |
| `ChangePasswordScreen` | generic `account.failureMessage` (T55, `D-T55-2`) | **unmet**, no conflict in principle |

Measured: **no production file in `frontend/src` reads `detail`, and no screen distinguishes a `400`.**
The SPA currently shows none of any problem document — T54 made that an explicit, mutation-backed claim.

## 7 · Task 57 is not blocked

`noClientSideBreachLookup` is a negative source/network claim — that nothing calls a breach-range service.
It needs no contract change and no conflict resolved. **It is buildable today, and T56 is not.**

## 8 · Conclusion

T56's one-sentence task text rests on three independent blockers: the contract declares no response that
carries the message, a LOCKED rule forbids showing the field it lives in, and R15 mandates the opposite
behaviour on one of the three screens. None is mine to resolve — `spec/` and `contracts/` are not this
task's to edit — so they go to the owner as `OQ-T56-1` … `OQ-T56-3`.

**Phase 0 complete.** No code changed.
