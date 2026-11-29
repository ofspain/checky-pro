<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T54 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

---

## 1 · The named-test scope, read as the prompt gives it

The prompt scopes **four** named tests to R4/R15 — and one of them has no owner:

| | |
|---|---|
| `verifyFailureShowsOneUniformMessage` | T49 · exists · **read for its shape, not edited** |
| `passwordResetSuccessSaysSignInOnThisDeviceOnly` | T53 · exists · **one case rewritten** |
| `passwordResetFailureUsesSameUniformMessage` | **T54 · this task** |
| `silentReauthAfterRevokeAllFails` | **orphaned** — `package.md:191` maps it to R15, and its only owner, **task 65, is struck through** |

**That orphan is deliberate, not a defect.** `tasks.md:118-121` cuts units 60–65 and says why:

> *"`trackRefreshTokenIfPresent` creates a family only when one is present … revoke-one and revoke-all have
> **nothing to act on** for an SPA-originated login either. The 6 units originally here are cut from Phase
> 1a's scope — **kept below, struck through, for traceability rather than deleted and renumbered.**"*

So §8's requirement→test index simply does not prune struck units. **Recorded here so a later phase does not
'discover' a missing R15 test and try to build it.** In the built scope, **R15's test obligations are
discharged by T53 and T54 alone.**

### And a correction about my own T53 work

T53's Phase 0 established, from `services/auth` source, that a `checky-spa` login has no refresh-token family
— **the exact conclusion `tasks.md:118` already states in prose**, in the spec package every phase reads. I
re-derived it the hard way and took two false negatives doing so. **The lesson is not "measure less" — the
measurement was right and the spec's prose is not an instrument. It is: read the strike notes first, because
they say what was cut and why.**

## 2 · Steps

### Step 1 · Create the suite

`frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx`

**Reuse T53's helpers by their real names** (Kimi's design guessed three that do not exist — there is no
`installTransport` or `teardownCurrent`; the transport helper is `installTypedTransport(status, body,
contentType)`, and T53 unmounts inline as T48 does):

`read` · `withoutComments` · `installBrowserRequest` · `installTypedTransport` · `installNeverAnswering` ·
`installTransportFailure` · `settle` · `arrive(path, { strict })` · `field` · `submitControl` · `region` ·
`type` · `send({ strict, token, password })`

```ts
const FAILURE_TEXT = `${en.passwordReset.heading}${en.passwordReset.failureMessage}`;
```

### Step 2 · The cases

| § | Case | Holds |
|---|---|---|
| **1** | `400` rejection renders the uniform failure | AC1 |
| **1** | a **tokenless** arrival renders it, and sends nothing | AC1 |
| **1** | an **empty** `?token=` renders it, and sends nothing — *a distinct input, not a distinct origin (D-T54-4)* | AC1 |
| **1** | a **dropped connection** renders it | AC1 |
| **2** | **the nine-status loop**, `textContent === FAILURE_TEXT`, each status carrying the reason it is in the list | AC1, AC2 |
| **2** | a **detailed problem document** — `type`, `title`, `detail`, a timestamp, an email — renders `FAILURE_TEXT` and **none of the server's words** | AC1, AC3 |
| **2** | **three origins, byte-identical** — `innerHTML`, focus target, region text — **and each contains `failureMessage`, and none is empty** (D-T54-3) | AC4 |
| **3** | the **reason vocabulary**, nine needles | AC3 |
| **3** | its **control** — each needle catches a real violation sentence | AC3 |
| **3** | its **guard** — no needle is a substring of the screen's own failure copy | AC3 |
| **4** | the failure state holds **no `<a>` and no `<button>`**, on every origin | AC9 |
| **5** | **provenance, both ends** — every key via `t('passwordReset.<key>')`; no catalogue sentence as a literal in source, read through `withoutComments` | AC5 |
| **6** | the **token** appears in no `textContent` and no `innerHTML` of the failure state | AC6 |

AC7 is inherited from the tree-wide timer scan; AC8 is Step 3; AC10/AC11 are Phase 6/7.

### Step 3 · Rewrite T53's case at `:514-522`

**Rewritten, not deleted** (D-T54-1), into the executable attribution pin:

```ts
it('leaves the uniformity proof to the case that owns it, and fails if that case is renamed away', async () => {
  const owner = await read('features/account/passwordResetFailureUsesSameUniformMessage.test.tsx');
  expect(owner, '…the uniform-failure proof was renamed or removed, so this screen is unproven')
    .toContain('renders the uniform failure for every status');
});
```

The comment must record **why** it is a pin and not the equality claim T48 used: T54's AC4 **is** that claim.

## 3 · Harness rows planned

**AC11 is satisfied here and nowhere else (D-T54-2)** — there is no red-first run for a test-only task.

| Row | Mutant | Expected |
|---|---|---|
| **TR67** | failure copy becomes a **hardcoded English literal** | provenance's literal end only |
| **TR68** | the failure **names a reason** (`'This reset link has expired.'`) | the vocabulary |
| **TR69** | **one status renders something else** (`response.status === 429` → a different message) | the loop's 429 row |
| **TR70** | the **tokenless** branch renders a *different* message | the byte-identical case |
| **TR71** | the failure renders the **token** | AC6 |
| **TR72** | the failure gains a **`<TextLink>`** action | AC9 — OQ-T54-1's decision made load-bearing |
| **TR73** | the attribution pin's **owning title is renamed** | AC8's pin |
| **canary** | the screen **renders nothing** | every rendering case |

**TR69 and TR70 are the two that matter**: one proves the loop carries information rather than nine copies of
one assertion, the other proves the cross-origin comparison is not two emptinesses agreeing.

## 4 · Risks

| | |
|---|---|
| **The loop could be nine identical assertions** | TR69 moves exactly one status; if it kills nine rows, the loop measures one thing |
| **Byte-identity satisfied by emptiness** | the three-assertion form (D-T54-3) |
| **The vocabulary colliding with the screen's own copy** | the guard, after T52's false positive |
| **Rewriting T53's case could silently drop coverage** | the pin is executable, and the rewrite keeps the file's case count unchanged |
| **A helper copied without its assertions** | T47's lesson — the helpers come from T53 **with** their guards |

## 5 · Verification

```
pnpm vitest run src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx \
                src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx
pnpm tsc --noEmit && pnpm oxlint src && pnpm vitest run
python3 -I .ai/prompts/frontend/T54/artifacts/07-mutation-harness.py
```

Baseline **2193**; this task adds cases and removes none, so the total must **rise**, and the harness must
assert its own baseline.

## 6 · Out of scope

R17's breach copy (task 56) · wiring `createRateLimitNotice` (OQ-T54-3) · any production file · any `spec/`
file — **including the orphan in §1, which is traceability and must not be "fixed"**.

---

**Phase 5 complete. Next is Phase 6 — Implementation.**
