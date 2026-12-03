<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T58 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Result** | 23-case suite · **2314 / 2314** (49 files) · `tsc` 0 · `oxlint` 0 · **no production change** |

---

## 1 · The asymmetry is the suite, and AC1 could not claim one thing of all three

The two settle-only surfaces are uniform **by not looking** — `.then(() => setStatus('acknowledged'), …)`,
a zero-argument arrow — so their full outcome is identical across five genuinely different hostile
responses. That is AC1's strong half, and AC1b pins the mechanism because it is an accident one refactor
away from ending.

`register` reads the response, because T56 made it render the server's sentence. **Five hostile sentences
therefore produce five different texts**, and no amount of test design makes that false. So AC1 compares
the **non-text** observables on register — destination, DOM shape, styling, all identical — and **AC9**
asserts the text difference exists on purpose, citing the owner decision.

**AC9 asserts that a leak exists.** That was the only honest option: omitting it leaves the decision as
prose in an artifact, and asserting the opposite would be a production change nobody approved. Its value is
that **a future reversal breaks it** — the signal the next task needs.

## 2 · AC6 failed first, exactly as Phase 5 predicted, and the failure was more precise than the pass

The first version forbade the word `admin` in `routes.tsx`. It failed: `AUTHENTICATED_ROUTE_PATHS` already
lists `'admin'` as a path that **requires a session**, with no screen attached.

That is a better finding than "absent". **L4's carve-out is pre-declared but inert**, so the claim splits:

| half | assertion |
|---|---|
| positive | the admin path **is** session-gated, so removing the gate fails the case |
| negative | no route has an element attached, and **no production module fetches `/admin/…`** |

The second negative matters because the generated client can reach **eight** `/admin/accounts/…`
operations — a module could call one with no route at all. That scan walks production source,
comments stripped, with a lower bound on the file count so an empty walk cannot pass.

Phase 5 named this as risk 1 and prescribed the fix (bound the scan, assert the positive). Writing the risk
down turned a surprise into a step.

## 3 · AC4 is sameness **and** non-emptiness, and Phase 4's correction is why

Kimi's finding 8 claimed these screens *"use no className or inline style today"* and recommended asserting
absence. The screens' own source carries none — they compose `app/ui` primitives, which carry plenty — so
the **rendered DOM is richly classed**. Asserting absence would have reproduced the vacuity T29's AC4
recorded in its own comment: `toEqual([[], [], [], [], []])` passed for 27 units because five empty lists
are perfectly identical.

Every equivalence in this suite therefore carries a non-emptiness guard: AC1 requires text over 20
characters and a DOM shape over 3 nodes, AC4 requires at least one style attribute per surface.

## 4 · Vacuity defences, since every core claim is an equivalence

| guard | why |
|---|---|
| **AC2 first in the file** | five fixtures that were secretly one would satisfy every equivalence — Kimi's F2 objection to T29 |
| each sentence names **its own** state and no other's | five distinct sentences all saying "locked" would be distinct and useless |
| **cross-suite control** | T58's five states must equal T29's five, extracted from T29's source with a lower bound, so the suites cannot drift |
| `SURFACES` pinned | a dropped row would silently shrink the claim |
| AC5's `DeferredSentence` control | the clock-at-zero cases assert presence; without a control they pass whether or not fake timers are installed |
| lower bounds on every text scan | T57's TR108 — a regex matching nothing makes every assertion pass |

## 5 · Files

**Created:** `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`.
**Modified: nothing.** The freeze's measurement-only lock held, and Phase 5's "expected: none" was correct —
the first phase in several tasks where the file prediction needed no amendment.

**Phase 6 complete.**
