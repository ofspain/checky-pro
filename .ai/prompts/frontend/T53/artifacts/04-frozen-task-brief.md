<!-- MODEL: Human Approval — Phase 4 (Owner Gate / Frozen Task Brief). -->

# frontend · T53 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |

Kimi's four decisions are **ratified**. Its screen design is ratified **with four corrections**, one of which
is a defect rather than a preference. One new open question goes to the owner.

---

## 1 · The four open questions, decided

| | |
|---|---|
| **OQ-T53-1** | **T53 builds the whole screen** — form, submit, success *and* a minimal failure state. The T48→T49 precedent is exact, and without a failure branch AC2/AC3/AC10 have nothing to measure. |
| **OQ-T53-2** | **No client-side password guidance.** R1 is scoped by its own words to *"the registration form"*, the contract's `newPassword` is unbounded, and R17 puts policy on the server. |
| **OQ-T53-3** | **The success state links to `/app/sign-in`**, through the exported `SIGN_IN_PATH` — **verified to exist** at `routes.tsx:27`, whose own comment records that `SignedOutScreen` links through it *"never a literal"*. |
| **OQ-T53-4** | **Success renders in place.** §4c has nine public paths and no reset-acknowledgement path; and the token is in the URL, so navigating away would either drop it or carry it. |

## 2 · Kimi's design, verified where it mattered

| Claim | Verdict |
|---|---|
| `SIGN_IN_PATH` is available | **TRUE** — `routes.tsx:27` |
| `{ response }` keeps the call a **non-reader** for T175's scan | **TRUE, measured against the scan** — `bound` needs `= await`, `namesData` needs `data` **inside the `.then` destructure**; `{ response }` matches neither, so `parseAs: 'stream'` is required and correct |
| The failure copy names no reason | **TRUE, and it matches a measured house pattern.** `catalogue.ts:160-174` records that `'This verification link is not valid'` *"states the outcome without diagnosing it"*, and that the key is **flat because a nested one crashed the copy scan** (D-T49-4). `'This reset link is not valid.'` is its parallel |

## 3 · Corrections — the screen, frozen

### D-T53-1 · The arrival effect collapses, and the `handled` ref goes

Kimi's arrival effect is **internally contradictory and would reintroduce the bug the brief named**:

```ts
// Do NOT latch `handled` here; latch only when a real request is about to leave.
handled.current = true;          // ← the next line latches it
setStatus('form');               // ← a no-op; status is already 'form'
```

Latching on arrival makes a **later `params` change carrying a real token inert** — precisely the mistake
`VerifyScreen`'s header documents. And the deeper point: **this screen's request leaves from a click, not
from an effect**, so StrictMode's double-invocation of effects cannot double it. The ref has nothing to
guard.

**Frozen:** no `handled` ref. One effect, whose only job is that **a tokenless or empty-token arrival shows
the uniform failure** — consistent with T49's pinned *"a tokenless arrival and a rejected token render the
SAME uniform failure"*. The submit handler re-reads the token and refuses to send without one.

### D-T53-2 · Focus is keyed on the state, and skips `submitting`

The two parents disagree, and **T53 is the first screen where that disagreement matters**:

| | |
|---|---|
| `VerifyScreen` | `}, [])` — on mount, deliberately not depending on whether a token arrived |
| `PasswordResetRequestScreen` | `}, [status])` — on the state change |

Neither parent has a **form that is replaced after a mount focus**. Here the `<Form>` unmounts on success, so
if focus sat on the submit button it falls to `<body>` — an L11 failure neither parent can have.

**Frozen:** one effect, `[status]`, that focuses the heading **unless the status is `submitting`** — because
the form is still mounted then and stealing focus mid-flight would be a new regression. It fires on mount
(status `form`), and on entering `success` or `failure`.

### D-T53-3 · The success branch needs a fragment

Kimi's ternary arm has two sibling elements and **does not compile**. The arm wraps them.

### D-T53-4 · The StrictMode case stays, with a different reason

It no longer measures an effect guard; it measures that **one click produces one request** while StrictMode
double-renders. Worth keeping and worth the comment saying which risk it covers, because the inherited case
title would otherwise imply VerifyScreen's.

### Unchanged from Kimi

State shape (minus `handled`), the submit handler, `parseAs: 'stream'`, `response.ok` to choose the branch,
`setStatus('submitting')` clearing a previous failure, the primitive set, and all seven catalogue keys —
flat, per D-T49-4.

## 4 · Acceptance criteria

**AC1–AC15 stand as the TIB froze them.** **AC4 and AC5 are the task**: the success state says sign in again
on *this device*, and makes **no cross-device claim**.

## 5 · Required tests — frozen

| | |
|---|---|
| **Named** | `passwordResetSuccessSaysSignInOnThisDeviceOnly` |
| **AC5 is a vocabulary, not a sentence** | a forbidden-word list — *other devices, everywhere, all sessions, other browsers, everywhere else, all your devices* — over the rendered text, **with a control proving the list catches a real violation.** A bare absence assertion is the shape T42's vacuous storage claim had |
| **Provenance, both ends** | every key through `t()`, **and no English literal in source**. T52's TR50 showed end one alone lets a hardcoded fallback ship |
| **Credentials go nowhere** | the **token and the password**: not in the DOM, not in any URL (router **and** window halves, each with a control), not in either storage (`Storage.prototype` spy with a control) |
| **Token handling** | tokenless arrival → uniform failure; a token arriving **after** a tokenless one still submits; **one click, one request** under `StrictMode` |
| **Focus** | the heading is focused on mount **and** on entering success or failure, and **not** on `submitting` — the last clause is the one D-T53-2 adds, so it needs its own case |
| **Must not regress** | the **four** count-mirroring files, both route-set pins, the **count-exact** credential table, the timer scan, T175's census |

## 6 · Files — ten to modify, two to create

**As the TIB measured them**, including `routesResolveUnderAppPrefixOnly` (T52's brief wrongly exempted it)
and **two** credential rows, not one. The two measured **exemptions** stand: the service-worker suite's `12`
counts the edge path map, and the `...RendersNoPasswordField` scan is scoped to sign-in.

**Kimi adds one the TIB missed:** `routesResolveUnderAppPrefixOnly` has a case resolving `/app/reset?token=…`
which will now **mount the screen**, so it needs a transport stub like the `verify` case above it. **An
eleventh edit inside a file already in the list** — the same shape as T52's lesson, one level down.

## 7 · Open questions for the owner

**OQ-T53-5 (new).** **R4 and R17 both govern a non-`204` on this endpoint, and the client cannot tell them
apart.** A bad token must show the uniform failure (R15→R4); a password rejected for breach or policy must
show **the server's message as returned** (R17). The contract declares **only `204`**, so there is nothing to
discriminate on. T53 freezes the **L4-safe** behaviour — one reason-naming-free failure — and does **not**
resolve this. **T54 (R15+R4) and T56 (R17) will meet here**, and one of them needs a discriminator the
contract does not currently provide.

**Carried:** OQ-T52-3 — and note **T53 is the screen the reset email links to**, so unlike T52's screen it has
a way in · FU-T52-1 · FU-T43-2 · OQ-T43-9.

---

**FROZEN. Phase 5 — Implementation Plan — may begin.**
