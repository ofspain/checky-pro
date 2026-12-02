<!-- MODEL: Claude Opus 5 — Phase 9 (Review Response). -->

# frontend · T56 · Phase 9 — Review Response

| | |
|---|---|
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Result** | 1 finding accepted and fixed · 16 Positives confirmed · **TR131** added · 2291/2291 |

Kimi returned **16 Positives and one Minor**. The Minor is correct, and it is the sharper version of the
very problem this task has an acceptance criterion for.

---

## I15 — accepted, and it is AC10's own failure

> *`RegisterScreen.tsx:59-65` still states "NOTHING BRANCHES ON THE RESPONSE" … T56's handler now reads
> `error` and branches on `classifyRejection(error).kind`.*

**Verified at source before accepting**, per the standing rule that several Kimi findings in this project
have been factually wrong or already resolved. This one is exact. The paragraph read:

> *"**NOTHING BRANCHES ON THE RESPONSE** (R2, L4), and that is still exactly true after the navigation
> landed. The handler awaits the call and leaves; it does not read the body, does not look at the status…"*

Every clause of that is now false.

**The irony is the finding.** AC10 exists *specifically* so this task does not leave a stale instruction
behind — and I rewrote `ChangePasswordScreen`'s header while leaving the screen whose header T56 falsified
**harder**. `ChangePasswordScreen`'s old text was a *recommendation* not to read the body; this one was a
flat factual claim about the handler's behaviour.

**Why the instrument missed it:** AC10's case read one file, while the criterion is about *this task's
effect on the codebase's records*. That is precisely T57's `SCAN_ROOTS` mistake — an instrument reading one
location while its claim covers every place the claim could be false — and it recurred two tasks later in a
task that had read T57's artifact.

### The fix, in three parts

| | |
|---|---|
| **the record** | the paragraph is rewritten, and says what changed rather than being quietly deleted |
| **the instrument** | the AC10 case now reads **both** screens, with a needle each |
| **the measurement** | **TR131** restores the stale sentence and **kills** — `KILLED/own` |

TR131 matters beyond this finding: the widened case is a **record** case, and *a record case with no row is
exactly how the stale header survived in the first place.* Phase 7 named two unmeasured record cases and
accepted both; one of them was hiding this. The count is now **21 of 22 targeted**, with one record case
left — the `D-T55-2` note.

## What the rewritten paragraph says

Not just that the claim changed, but **why R2 still holds**:

For forty-two tasks R2's uniformity was *a property of the handler doing nothing* — which also meant **a
400 reached "Check your email" for an account the server had refused to create.** R2 is now held by an
**enumeration** instead of by ignorance: exactly one outcome keeps the visitor on the form, and 202, 409,
500, an unrecognised `type` and an absent body all still reach the same single destination. The paragraph
also records that `response.ok` would have broken this, and that **TR123 is the row which must keep dying.**

## The sixteen Positives

Confirmed, not merely accepted. Three are worth naming because they credit findings the harness produced
rather than the design: **I13** (TR126's `inherited` attribution exposing a case that measured prose),
**I14** (the 204 that cannot carry a body, re-aiming the test to registration's 202), and **I17** (the
harness process faults recorded honestly rather than omitted).

Kimi also confirmed the three OQ resolutions independently — **I10** (`mismatchMessage` as its own string),
**I11** (`<Text>` escaping the first response-sourced string the SPA has ever displayed), **I12** (the
password field left filled).

---

**Phase 9 complete.** Gates: `tsc` 0, `oxlint` 0, **2291 / 2291**, TR131 `KILLED/own`.
