<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T54 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `artifacts/08-independent-review.md` |
| **Produces** | `artifacts/09-review-resolution.md` |

**Thirteen findings. Eleven accepted as stated, one rejected on measurement, one accepted with its reasoning
corrected — and the rejection is where the real gap turned up.**

---

## 1 · Rejected: the "2 disagreements (TR70, TR71)" claim

Kimi's verification table reports **2 disagreements** and its closing paragraph explains them:

> *"The harness classifies them as `inherited` because the kills span task boundaries … **TR70** … T53's
> tokenless-arrival case **also fails** because the failure no longer renders identically."*

**Every part of that is contradicted by the committed run.**

| | |
|---|---|
| `07-mutation-run.txt` | **`disagreements: none`** |
| TR70 | `KILLED own … (**1** failed of 2213)`, `in: [passwordResetFailureUsesSameUniformMessage.test.tsx]` — **one** case, in **one** file |
| TR70 / TR71 scores | `expected own → got KILLED/own → as expected` |

**TR70 did not kill anything in T53's suite.** It changes focus only for the tokenless origin, and T53's
tokenless case asserts `textContent`, which focus does not touch. **That is the entire point of the row** —
I9's own finding in the same review says the text assertions stay green, so the review contradicts itself
one section apart.

### And the attribution theory is wrong independently of the run

```python
by_own = bool(own_new)
own = "own" if by_own else "inherited"
```

`OWN_TESTS` lists **both** suites, so `inherited` means killed **only outside** this task's files. A kill in
T53's suite would still be `own`. **A kill "spanning task boundaries" cannot produce `inherited` here, so the
mechanism Kimi describes cannot occur.** *(Same shape as T53's phase 11, where a claimed TR62 disagreement
was refuted by the run and by the reviewer's own next paragraph.)*

## 2 · Accepted with its arithmetic corrected — **and this is the finding that matters**

**I9** says TR74 *"kills 18 of 24 cases; the 6 survivors are source scans, controls, and guards."*

The **18** is right; the rest is not. T54's suite has **20** cases, not 24 — 24 is T53's. Splitting the kill
list by file: **16 of T54's 20 died**, plus 2 in T53's suite. So T54 has **four** survivors, not six.

**Checking those four is how a real gap appeared, and Kimi's wrong denominator is why it did not see it:**

| Survivor | Why it survived |
|---|---|
| `takes the failure copy from the catalogue…` | a **source scan** — correct, it never renders |
| `CONTROL - every reason word catches a real violation…` | a **pure** case — correct |
| `names no reason for the failure, whatever the status (L4)` | **vacuous** — the form contains no reason words either |
| `renders the token nowhere in the failure state` | **vacuous** — the form contains no token either |

**Two of the four pass on a screen that is not in the failure state at all.** Both are negative assertions
with no positive anchor — the exact shape of T42's storage claim, which was vacuous from birth and survived
because what it asserted was an absence. They are *measured* (TR68 kills the first, TR71 the second), so
nothing here is unheld. **But neither case can tell the failure state from a form**, and the canary is what
revealed it.

**F6 → Phase 10:** give each of those two cases a positive anchor — assert `failureMessage` **is** present in
the same case — so neither can pass unless the failure state actually rendered. This is **D-T54-3's lesson
applied twice more**: sameness and absence both need a non-emptiness check beside them.

## 3 · Accepted as stated

| | |
|---|---|
| **I1, I2** | test-only; the rewrite is executable — TR73 kills it |
| **I3** | the loop is nine measurements — TR69 kills one row |
| **I4** | AC4 is guarded against vacuity — and **I4 is the finding that refutes Kimi's own closing paragraph** |
| **I5** | the guard is what makes TR68's third kill legible |
| **I6** | OQ-T54-1 is load-bearing — TR72 |
| **I7, I8** | token breadth is appropriate; provenance holds at both ends, two suites scanning one screen is expected |
| **I10** | **AC7 has no row** — accepted, Phase 10 |
| **I11** | **empty-token has no mutant** — accepted, Phase 10 |
| **I12** | **AC9's `<button>` half unmeasured** — accepted, Phase 10 |
| **I13** | one dedicated loop mutant is deliberate |

I10–I12 restate Phase 7's F2–F4 — **Kimi found no gap the self-review had not already named**, which is now
the **second task running** where that has happened (`FU-T49-1`: each phase sees only the previous artifact,
so an independent review of a self-review tends to converge on it).

## 4 · Phase 10's work

| Row | |
|---|---|
| **TR75** | a `setTimeout` delays one failure origin — **AC7** (I10) |
| **TR76** | the screen submits an **empty** token — **AC1's send-nothing half** (I11) |
| **TR77** | the failure gains a **`<button>`** — **AC9's other half** (I12) |
| **F6** | **positive anchors** on the two vacuous survivors, then **TR74 re-run** to confirm they now die |

**F6 is the one that changes a case rather than adding a row**, and the re-run is the proof: if TR74 still
leaves them standing afterwards, the anchor did not work.

## 5 · Carried

**OQ-T53-5** (task 56) · OQ-T52-3 · FU-T52-1 · **FU-T43-2 — sixth copy** · OQ-T43-9 · FU-T49-1.

---

**Phase 9 complete. Next is Phase 10 — Test Generation.**
