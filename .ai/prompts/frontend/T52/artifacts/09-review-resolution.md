<!-- MODEL: Human Approval — Phase 9 (Review Resolution). -->

# frontend · T52 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/08-independent-review.md` |
| **Produces** | `artifacts/09-review-resolution.md` |

Kimi verified independently — **23/23** in the affected suites, **2167/2167** whole, **6/7 killed with TR47
surviving**. **Thirteen findings: ten positive, one Medium, two Minor.** Every line citation I checked
resolves to what it claims, which is worth saying because it has not always been true.

---

## I6 — **ACCEPTED.** The provenance gap is Phase 10's first job

The Medium, and it agrees with the row I wrote **expecting it to survive**. Recommendation taken: a source
scan for the `t('passwordResetRequest.…')` calls.

**Phase 10 will close both ends, not one.** T45's lesson is that *provenance has two ends and the DOM sees
neither* — so asserting the lookups exist is half of it; the screen must also be shown to contain **none of
the English literals**, or a screen that called `t()` *and* hardcoded a fallback would still pass.

## I11 — **ACCEPTED**, with its reasoning sharpened

Kimi says the URL assertions are *"not vacuous — a real leak would be caught"* and that a control would still
help. **Right on both counts, and the reason is more specific than the finding states:** the case covers **two
different channels**, and each is seen by only one half of it.

| Leak shape | Seen by |
|---|---|
| the screen calls `navigate()` with the email in a query | **`router.state.location`** — a memory router moves |
| the screen calls `window.history.replaceState` | **`window.location`** — a memory router is **blind** to it (T51) |

So neither half is redundant, and **the `window.location` half is the one that looks like a constant** — it
reads `''` on every passing run, which is exactly the shape T175 caught when a probe's column read the same
value on every row and carried no information. **Phase 10 adds a control that moves `window.location` and
shows the assertions see it.**

## I13 — **CORRECTED.** The flake was measured, and that is why it is on the record

> *"FU-T52-1 (flake risk) is **noted but not measured** … No action is required **unless flakiness is
> observed**."*

**Flakiness was observed — that is the entire reason the item exists.** It is not a risk I imagined:

| | |
|---|---|
| Observed | **one failure in five whole-suite runs**, in `loginChallenge… > "CONTROL: a counter installed after the click sees nothing at all"` |
| Isolated | passes — 53/53 |
| At HEAD without my change | green, so it is not mine |
| Mechanism | it asserts after **exactly two `turn()`s**, so under load the handover has not been observed and `toHaveLength(1)` reads `0` |

The correction matters because the recommendation follows from the error: *"monitor **if** harness runs become
unstable"* would leave a known zero-baseline hazard unwatched until it silently misattributes a row. **It
stays recorded as FU-T52-1, in a file that is not this task's**, and Phase 10 does not touch it.

## I12 — noted, no action

OQ-T52-3 was accepted at the freeze. Kimi's framing is right: a demo-path gap, not a correctness one.

## I1 – I5, I7 – I10 — confirmed, no action

The screen's shape, the route and catalogue, T175's census row, TR42 as AC4's load-bearing mutant, TR46 and
the timer scan, the guarded baseline, the leak detector's collision guard, the transport-failure cases, and
the source scans.

---

## Phase 10's work

1. **Close TR47** — a provenance case holding **both ends**: every key looked up through `t()`, and **no
   English literal in the screen's source**. TR47 must then die.
2. **A control for the URL case** (I11), proving `window.location` can move in this suite.
3. **Harness rows** for each, and a re-run in which **TR47 is expected to be KILLED**.

**Carried open:** OQ-T52-3, **FU-T52-1**, FU-T43-2, OQ-T43-9.

---

**Phase 9 complete. Next is Phase 10 — Test Generation.**
