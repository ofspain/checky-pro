<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T54 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` |

## T54 — Reset failure is uniform (R15, R4) · **CLOSED PASS**

| | |
|---|---|
| **Source files changed** | **2** — exactly what Phase 4 froze |
| **Production files changed** | **none** |
| **Whole suite** | **2213 / 2213** · `tsc` 0 · `oxlint` 0 |
| **Harness** | **10/10 regressions + canary** · 0 survivors · 0 broken · 0 disagreements |
| **Commits** | **18** |

```
frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx   (new, 20 cases)
frontend/src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx (1 case rewritten)
```

---

## What this task is

T53 built the reset screen and a failure state. **T54 makes the uniformity measurable** — the same
relationship T49 had to T48. The server already enforces it: `AccountService.resetPassword` throws **one**
`VerificationTokenRejectedException` for a bad, expired, used or ineligible-account token, and
`AccountExceptionHandler` maps it to a fixed 400 with no `detail`. **The client is the only half that could
break it.**

## The six things worth keeping

**1 · A loop is only nine measurements if a mutant says so.** TR69 changes what one status renders and kills
**exactly one row**. Had it killed nine, the loop would have been one assertion written nine times.

**2 · An absence needs a positive anchor, exactly as a sameness does.** The canary left `names no reason` and
`renders the token nowhere` standing, because TR74 replaces the failure state with a **form** — which
contains neither a reason word nor a token. Both now assert the failure message **is** present first, and the
proof is the count: **TR74 went 18 → 20, and the two new names are those two cases.**

**3 · The precedent said "rewritten, not deleted" in its own words.** Kimi's design said to delete T53's
duplicated case. T48's equivalent carries the instruction — *"REWRITTEN, NOT DELETED"* — and the reason: it
was written expecting to fail when T49 landed and **passed**, because *"five empty strings are equal too."*
So it became an executable attribution pin (TR73 kills it), and T54's cross-origin case asserts
non-emptiness.

**4 · Four named reasons must not become four cases.** The server makes them one event, so four cases would
be four indistinguishable fixtures with four different titles — a case title as a claim with no instrument.

**5 · A BROKEN row is not a kill, and the machinery is what remembers that.** The first Phase 10 run returned
**4/10 with 6 BROKEN**, five of them rows that killed cleanly in Phase 7. The tell: the "never ran" counts
differed on every row — 280, 25, 541, 98, 181, 73 — where a compile error fails identically. That is
**FU-T42-1**. Nothing was scored; six disagreements were raised. **This project credited a BROKEN mutant as
KILLED in T36 and again in T173** — the guard added after those caught it.

**6 · Verify a review's prose, not just its findings.** Both Kimi gates were sound on substance and wrong in
the same two ways. Phase 11 repeated, for the **second time**, a disagreement the run denies (`TR71 →
KILLED/own`, `disagreements: none`) — and the `inherited` mechanism it describes **cannot occur**, since
`OWN_TESTS` holds both suites. It also repeated Phase 8's denominator error (20 of T54's cases, not 24),
**which is what had hidden the two vacuous cases in the first place.**

## Corrections I made to my own earlier phases

| | |
|---|---|
| **Phase 1 → Phase 2** | I said an action would bring back "the full T53 pin set". The file's own comment says otherwise: `RENDER_SITES` lists **files**, this screen is already on it, and the only pin that would fire is the catalogue key-set — *"THIS PIN CAUGHT THE SAME MISTAKE TWICE, ONE TASK APART"* |
| **Phase 5** | `silentReauthAfterRevokeAllFails` has no owner, and that is **deliberate** (`tasks.md:118` keeps units 60–65 struck "for traceability"). It records the conclusion T53's Phase 0 re-derived from backend source the hard way — **read the strike notes first** |
| **Phase 7 → Phase 10** | I wrote that AC7's instrument "lives entirely outside this task." TR75 kills **3 cases inside** it, because `settle()` awaits two microtasks and a 50 ms timer has not fired |
| **A piped `tsc` lied** | `pnpm tsc --noEmit \| tail` printed `exit=0`; a pipeline's status is its last command's (T36's lesson). The real `TS2322` was caught by the end-to-end build gate |

## Honest limits

TR76 measures the empty-token case's **rendering**, not its `sent` half — a one-line mutant cannot both
submit an empty token and keep the failure state · only **one** of the loop's nine rows has a dedicated
mutant, so **10/10 is not ten statuses** · R4's **action clause** is not satisfied on a literal reading, which
is recorded as **OQ-T54-4** rather than claimed as compliance.

## Open for the owner

| | |
|---|---|
| **OQ-T54-4** *(new)* | does R15's import of R4 carry the **neutral action** clause? If yes, the natural action is a link to `/app/reset/request`, which also closes **OQ-T52-3** |
| **OQ-T53-5** | a **contract gap**: the server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR` and orders them so they cannot co-occur, yet declares neither. **Task 56 must decide whether a client may read an undeclared `type`** |
| **Carried** | OQ-T52-3 · FU-T52-1 · **FU-T43-2 (sixth copy)** · OQ-T43-9 · FU-T49-1 · **FU-T42-1** |

---

**T54 CLOSED PASS. Next is task 55.**
