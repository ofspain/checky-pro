<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T54 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T54 — Reset failure is uniform · verifies `passwordResetFailureUsesSameUniformMessage` · cites **R15, R4** |
| **Produces** | `artifacts/00-repository-understanding.md` |

> **Reset failure is uniform.** A reset with a bad, expired, used, or deleted-account token shows the uniform
> failure.

---

## 1 · Architecture, as it bears on this task

Unchanged from T53's Phase 0: a React 19 SPA under `/app`, react-router, the generated `openapi-fetch`
client only, one flat i18n catalogue, 13 design-system primitives, Vitest + jsdom, one named suite per task.
**No persistence, no outbox, no resource-server security in this service** — those headings in the prompt
belong to the backend template.

**The relevant difference from T53: this task builds almost nothing.** T53 shipped the screen *and* a failure
state. T54's job is to **prove** that failure is uniform — the same relationship T49 had to T48.

## 2 · What this task touches

### Already exists

| | |
|---|---|
| **`PasswordResetScreen.tsx`** (T53) | one `failure` status reached from a non-`ok` response, a rejected promise, **and** a tokenless arrival. One `<Text>` showing `passwordReset.failureMessage`, no action |
| **`passwordReset.failureMessage`** | *"This reset link is not valid."* — deliberately the parallel of `verify.failureMessage`, names no reason |
| **`verifyFailureShowsOneUniformMessage.test.tsx`** (T49) | the exact precedent: a **nine-status loop** over `[400, 401, 403, 404, 409, 410, 429, 500, 503]` with a documented rationale for each odd one |
| **`passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx`** (T53) | already asserts the uniform failure for a rejected token, a dropped connection and a tokenless arrival, and that **no reason is named** |

### New

`features/account/passwordResetFailureUsesSameUniformMessage.test.tsx`. **I expect no production change** —
but that is a prediction, not a finding, and the nine-status loop is what will test it.

## 3 · The backend, measured — and it answers **OQ-T53-5**

`AccountService.resetPassword` (`:196-215`) throws in a **fixed order**:

```java
consumeForPurpose(rawToken, PASSWORD_RESET).orElseThrow(VerificationTokenRejectedException::new);  // bad / expired / used
findByAccountUuid(accountUuid)              .orElseThrow(VerificationTokenRejectedException::new);  // row gone
if (!isPasswordResetEligible(account))  throw new VerificationTokenRejectedException();            // not ACTIVE or LOCKED
passwordPolicy.validate(newPassword, …);                                                           // ← ONLY AFTER ALL THREE
```

### All four of this task's named reasons are **one exception**

`AccountExceptionHandler:46-52` maps `VerificationTokenRejectedException` to a **fixed 400**, type
`INVALID_TOKEN`, a fixed title, and **no `detail`** — its own comment says it *"never distinguishes 'not
found' from 'expired' from 'already used' from 'wrong account state'."* **So the uniformity T54 must prove on
the client is already enforced on the server**, and the client half is the one that could break it.

### OQ-T53-5 was **wrong in its premise**, and the correction matters

I wrote at T53's gate that *"the contract declares only `204`, so there is nothing to discriminate on."*
True of the contract — **false of the running server**:

| | Status | `type` | `detail` |
|---|---|---|---|
| token rejected (R4's domain) | 400 | `INVALID_TOKEN` | **absent** |
| password policy / breach (R17's domain) | 400 | `VALIDATION_ERROR` | **present** |

**And they cannot co-occur**: the token checks run *before* `passwordPolicy.validate`, so a bad token never
reaches policy, and a policy error proves the token was good. **The two requirements are disjoint by
construction, not ambiguous.** What remains is a **contract gap** — neither response is declared — rather
than the behavioural collision I recorded. T54 should restate OQ-T53-5 in those terms and hand task 56 the
real question: *may the client read an undeclared `type`?*

### A LOCKED account is **not** a failure case

`isPasswordResetEligible` returns true for `ACTIVE` **or** `LOCKED`, and the method then calls
`account.unlock()`. **A locked account's reset succeeds and unlocks it.** So of the account states, only
`SUSPENDED`, `DELETED` and `PENDING` reach the uniform failure — which is itself the L4-correct outcome,
since a locked account is indistinguishable from an active one here.

## 4 · The landmine T49 left, still armed — and now pointing at T53's screen

T49's loop comment:

> *"429 is the one status with machinery already in the bundle that could render something else:
> `createRateLimitNotice` and `RateLimitNotice.tsx` exist and have **NO production consumer**, so R4's
> uniformity currently holds for a rate-limited verification **partly by accident**."*

**Measured today, both halves still hold** — and the seam is on the exact factory T53 uses:

| | |
|---|---|
| `<RateLimitNotice>` rendered in production | **never** |
| `createPublicAuthApi(rateLimit?)` | takes an **optional** notice; **all five** production call sites pass nothing |

So a rate-limited reset renders the uniform failure **because nobody wired the parameter**, not because
anything forbids it. T54's 429 row is the instrument that would fail if someone did.

## 5 · Established patterns to follow

One named suite per task · the status loop with a **documented reason for each odd status** · copy from the
catalogue, proven at **both ends** · scans read code not prose (`withoutComments`) · a negative assertion
needs a **control** · `Storage.prototype`, never an instance · **grep the numbers**, since the render-site and
union counts live in four files · commit tests before mutating.

## 6 · Known gaps and unknowns

| | |
|---|---|
| **Does R4's "neutral resend action" clause transfer?** | R4's own text is scoped to *"the verification request"* and requires *"one uniform failure message **with a neutral resend action**"*. R15 imports *"the uniform failure of R4"*. T53 shipped **no action**, and `catalogue.ts` records why: *"`failureAction` is this screen's, because a reset failure does not offer to resend a verification email."* **Whether T54 must add an action — and what it would be — is the task's real design question.** |
| **Is there a 410 or 429 on this endpoint at all?** | **I do not know.** The contract declares only `204`; the handler produces 400 and 409. The loop covers statuses an **edge or proxy** can produce regardless |
| **Does `passwordPolicy.validate` make a network call?** | not read this phase; R17 forbids a **client-side** breach lookup, which is task 57's claim, not this one |
| **Carried** | **OQ-T53-5** (restated above) · OQ-T52-3 · FU-T52-1 · FU-T43-2 (fifth copy) · OQ-T43-9 · FU-T49-1 |

---

**Phase 0 complete. Next is Phase 1 — Specification Extraction.**
