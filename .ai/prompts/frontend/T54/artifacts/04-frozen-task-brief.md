<!-- MODEL: Human Approval — Phase 4 (Owner Gate / Frozen Task Brief). -->

# frontend · T54 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |

Kimi's four decisions are **ratified**. Its test design is ratified **with four corrections**, two of which
come from precedents that say the opposite of what it proposed.

---

## 1 · The four open questions, decided

| | |
|---|---|
| **OQ-T54-1** | **No action on the failure state.** R4's neutral action is a *resend verification* affordance; a reset failure's would be a different control, with different copy and a different target. T53 shipped none, and **a case will assert the absence**, so the decision is held rather than merely taken |
| **OQ-T54-2** | not applicable |
| **OQ-T54-3** | **Do not wire `createRateLimitNotice`.** T49 chose to document the accident and pin it; `429` stays in the loop as the instrument that fails if a later task wires it |
| **OQ-T53-5** | **Out of scope, and restated:** a **contract gap**, not a behavioural collision. The server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR` and orders the checks so they cannot co-occur, yet declares neither. **Task 56 decides whether a client may read an undeclared `type`.** T54 reads no body |

**T54 is therefore a test-only task.** Two files: one created, one rewritten.

## 2 · Corrections

### D-T54-1 · T53's duplicated case is **rewritten, not deleted**

Kimi says *"Remove the duplicated case at lines 514-522 … and retarget it to the new T54 suite."* The line
citation is correct. **The removal is not**, and the precedent it mirrors says so in its own words:

> *"**REWRITTEN, NOT DELETED, as task 48's own comment asked** — and the rewrite is where the lesson is."*

**What it is rewritten into:** an **executable attribution pin**, the pattern T175 established — read the
owning suite's source and fail if the owning case's title is gone:

```ts
it('leaves the uniformity proof to the case that owns it, and fails if that case is renamed away', …)
```

**Why not the equality claim T48 used:** T49's loop had no home for it; **T54's AC4 is exactly that claim**,
so putting it in T53 as well would be the duplicate T173 forbids. *(My Phase 1 guessed T49's suite lacked a
tokenless arm and that this was the reason. **It has one, at `:161`** — the hypothesis was wrong and the
precedent stands on its own.)*

### D-T54-2 · AC11 cannot mean "fails first", and must not be allowed to look as if it does

**The screen already works.** Every case in a test-only task passes the moment it is written, so *"every new
case fails before its claim is true"* has no red-first run to point at. **AC11 is satisfied by the mutation
harness and by nothing else** — a row per claim, or the claim is unmeasured.

This is not pedantry. T48's rewritten case records the exact failure mode:

> *"Task 48 wrote this expecting it to FAIL when task 49 landed. **It passed.**"*

### D-T54-3 · The cross-origin case must assert **non-emptiness**, not only sameness

From the same precedent:

> *"what it asserted was a SAMENESS that the change preserved — and sameness between two screens says nothing
> about what is on either of them. **Five empty strings are equal too.**"*

So AC4's comparison is frozen as **three assertions**: the origins match each other, **and** each carries
`en.passwordReset.failureMessage`, **and** neither is empty. The brief already asked for a guarded baseline;
this names the case that proves why.

### D-T54-4 · An empty `?token=` is a distinct **input**, not a distinct **origin**

`missingToken = token === null || token === ''` — both take one branch. Keep Kimi's row (a real URL shape a
mail client can produce), but **the byte-comparison has three origins**: tokenless, non-`ok`, rejected
promise.

### Declined

Kimi's *"Success state contains no failure copy … can be asserted here too for isolation."* **T53 owns the
success state**; asserting it again is the duplicate D-T54-1 exists to avoid.

### Unchanged from Kimi

The helper set, `FAILURE_TEXT = heading + failureMessage` (the live region is empty in failure), the
nine-status loop with `429` deliberate, the detailed-problem-document arm, the reason vocabulary with its
control and needle-in-haystack guard, provenance at both ends, the token never rendered, and the timer scan
inherited.

## 3 · Acceptance criteria

**AC1–AC11 stand as the TIB froze them**, with **AC11 read as D-T54-2 requires**. **AC1 and AC4 are the
task**: every status renders the same copy, and every origin renders the same thing *and is not empty*.

## 4 · Required tests — frozen

| | |
|---|---|
| **Named** | `passwordResetFailureUsesSameUniformMessage` |
| **The loop** | `400, 401, 403, 404, 409, 410, 429, 500, 503`, **each with the reason it is in the list** — `410` because a used token would plausibly be given it, `429` because `RateLimitNotice` is unwired by luck |
| **Across origins** | `innerHTML`, focus target and region text, **plus non-emptiness and the failure message** (D-T54-3) |
| **No reason named** | the vocabulary, its control, and the guard that no needle is part of the screen's own copy |
| **No action** | the failure state holds no `<a>` and no `<button>`, on every origin (AC9, OQ-T54-1) |
| **Provenance** | both ends |
| **Must not regress** | T53's suite after the rewrite, the timer scan, T175's census, both route-set pins |

## 5 · Files — one created, one rewritten

| | |
|---|---|
| **Create** | `features/account/passwordResetFailureUsesSameUniformMessage.test.tsx` |
| **Rewrite** | `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` — the case at `:514` becomes the attribution pin |

**Every exemption Kimi lists is ratified**, and the measured reason for the most dangerous one stands: a
`TextLink` was the only change that could have touched `screensRenderThroughDesignSystemPrimitivesOnly`, and
OQ-T54-1 says no action — so **not even the catalogue key-set pin fires**. That pin has caught T48 and T49;
T54 avoids it by *not needing a key*, which is a different thing from having checked.

## 6 · Open questions for the owner

**None new.** Carried: **OQ-T53-5** (task 56) · OQ-T52-3 · FU-T52-1 · FU-T43-2 (fifth copy) · OQ-T43-9 ·
FU-T49-1.

---

**FROZEN. Phase 5 — Implementation Plan — may begin.**
