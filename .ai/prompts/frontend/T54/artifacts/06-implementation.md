<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T54 · Phase 6 — Implementation

| | |
|---|---|
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation.md` |

| | |
|---|---|
| **Suite** | **20 cases**, all passing |
| **Whole suite** | **2213 / 2213** (baseline 2193 **+ 20**) |
| **`tsc --noEmit`** | exit 0 |
| **`oxlint src`** | exit 0 |
| **Production files changed** | **none** |

---

## 1 · What was built

| | |
|---|---|
| **Created** | `features/account/passwordResetFailureUsesSameUniformMessage.test.tsx` — 20 cases |
| **Rewritten** | `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` — the case at `:514` |

**Exactly the two files Phase 4 froze.** T53's suite still reports **24 cases** — the rewrite replaced one
case with one case, so nothing was dropped quietly.

## 2 · The one failure, and the gate that caught it

The first full run came back **2212 / 2213**, and the single failure was **not** in either file this task
touches:

```
FAIL src/api/lintRejectsHandWrittenBackendFetch.test.ts
  > stops build at lint, so tsc and Vite never run on a violation (AC2, end to end)
AssertionError: passwordResetFailureUsesSameUniformMessage.test.tsx(107,25):
  error TS2322: Type 'Router | undefined' is not assignable to type 'Router'
```

Both symptoms had **one** cause. I had inlined the provider JSX inside the `act` callback, and **TypeScript
cannot narrow a module-scope variable across a closure boundary** — the callback could run after `router` was
reassigned, so `router` stayed `Router | undefined`. T53's `arrive` builds `tree` as a `const` *before* the
callback, which is why its identical code compiles. Mirrored, with a comment naming the trap.

**Worth recording: the run that found this was the whole suite, not `tsc`.** `pnpm tsc --noEmit | tail` had
reported `exit=0` because **a pipeline's exit status is its last command's** — a mistake this project has
made before (T36). The end-to-end build gate is what actually surfaced it.

## 3 · The cases

| § | Cases | |
|---|---|---|
| AC1 | 4 | 400 rejection · tokenless (sends nothing) · **empty `?token=`** (sends nothing) · dropped connection |
| AC1/AC2 | **9** | the status loop, `textContent === FAILURE_TEXT` |
| AC1/AC3 | 1 | a full problem document — `type`, `title`, a `detail` naming *expired* **and** *already used* **and** an email, a timestamp — renders `FAILURE_TEXT` and leaks none of it |
| AC4 | 1 | three origins, byte-identical **+ contains the message + non-empty** |
| AC3 | 2 | the twelve-word vocabulary, and its control-plus-guard |
| AC9 | 1 | no `<a>` and no `<button>`, on two origins |
| AC5 | 1 | provenance, both ends, through `withoutComments` |
| AC6 | 1 | the token rendered nowhere |

### Three notes on what the cases actually say

**The loop's it-title carries the status** (`… for every status - 429`), so a failure names the status
rather than making a reader count rows. **Its comment gives every status its reason**, including the one
that matters: `429` is uniform *by luck*, since `createPublicAuthApi(rateLimit?)` takes an optional notice
that all five production call sites decline to pass.

**The problem-document fixture is hostile on purpose.** Its `detail` names two of the four reasons the
backend promises never to distinguish, and carries an address — so a screen that rendered `detail` would
both break L4 and leak a third party's email.

**The cross-origin case asserts three things**, and its comment records why from T48's own words: a sameness
assertion passes when both sides are empty, so deleting the failure branch would leave it green without the
`toContain` and the length check.

## 4 · The rewrite (AC8)

T53's case became the **attribution pin**, with a comment recording both decisions:

- **Rewritten, not deleted** — T48's equivalent says *"REWRITTEN, NOT DELETED"* in its own comment.
- **Not** T48's equality claim, because **T54's AC4 is that claim** — so this is T175's executable pin
  instead, asserting *where* the proof lives and failing if it is renamed away.

## 5 · Deviations from the plan

| | |
|---|---|
| **D-T54-5** | The plan listed **nine** reason words; the suite has **twelve**. Writing the control made the gaps obvious — `unknown account`, `deleted` and `try again later` are the phrasings a well-meaning author reaches for, and `deleted` is the one of the four backend reasons the original list could not catch |
| **D-T54-6** | `arrive` takes no `strict` option and the suite has no `installNeverAnswering`. Both are T53's, and nothing here needs StrictMode or an in-flight state — **a helper copied without a caller is the T47 mistake in reverse** |

## 6 · Carried

**OQ-T53-5** (task 56) · OQ-T52-3 · FU-T52-1 · **FU-T43-2 — this is now the sixth copy of the transport
helper**, and the comment says so · OQ-T43-9 · FU-T49-1.

---

**Phase 6 complete. Next is Phase 7 — Self-Review.**
