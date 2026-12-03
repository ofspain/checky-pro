<!-- MODEL: Claude Opus 5 — Phase 9 (Review Response). -->

# frontend · T58 · Phase 9 — Review Response

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Result** | 14 Positives · 1 Observation · **1 claim corrected, which produced a real finding** |

Kimi requested no changes. **One factual claim was wrong, and checking it found a vacuity the review had
not.**

---

## 1 · I15 describes a canary I did not build

> *"The canary makes every behavioural case fail by answering with a response that would distinguish states
> if read."*

That was the **frozen brief's plan**. `TR-T58-11` as implemented does something else: **it never submits the
form.** Phase 7's artifact §5 named three rows and not the canary's mechanism, so the review inferred it
from the plan rather than the harness — a reasonable inference, and wrong.

The claim also overstated the result. Measured from the run log, the canary killed **5** cases: the
acknowledgement case, all three AC5 cases, and AC9. **It did not kill a single AC1 equivalence.**

## 2 · And that was the finding

With no submit, all five states render an **identical idle form** — still well over the 20 characters and
3 nodes AC1 asserted — so AC1 passed. Its "identical outcome" was **a comparison between five things that
did not happen.**

> Five identical nothings satisfy sameness perfectly. That is the vacuity T29's AC4 sat on for 27 units,
> arriving here by another route.

**This is the same correction I made to AC5 earlier in Phase 7** — *presence of text is not presence of the
outcome* — and I did not carry it across. A lesson learned on one instrument has to be applied to every
instrument that shares the shape, in the same pass, or it is not a lesson.

AC1 now asserts each of the five arrivals reached its surface's **own outcome marker**. Register's marker is
named once, so AC1's register arm and AC9 cannot drift apart.

**Verified:** the canary now kills **8** cases, up from 5, including all three AC1 equivalences.

## 3 · The fourteen Positives

Confirmed. Three credit findings the harness produced rather than the design — **I4** (AC5's vacuity),
**I5** (the mirror-surface blind spot), **I6** (four failed anchor attempts recorded rather than omitted).
**I8** is worth naming because it credits a *failed* first attempt: AC6 pins the ADMIN carve-out as
**inert rather than absent**, which is only known because the crude version failed.

**I13** is the Observation, and it is the right one to carry:

> *"future readers should understand AC9 before claiming T58 is 'about identical copy'."*

T58's headline claim is nuanced on purpose. Register's rendered **text** is not identical across states; its
destination, structure and styling are, and the text difference is a deliberate R17 consequence with the
contract as the trust boundary.

---

**Phase 9 complete.** Gates: `tsc` 0, `oxlint` 0, **23/23** named, canary kills 8.
