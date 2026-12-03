<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T58 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2314, exit 0
regressions:   18/18 killed
canaries:      ['TR-T58-11'] - none survived
survivors:     none
broken:        none
disagreements: none
```

**Coverage: 23 of 23 cases hold a targeted kill.** Nothing canary-only, nothing excused.

---

## 1 · The first pass looked perfect and was half-measured

Ten rows, **10/10 killed**, no survivors, no disagreements — and the coverage audit said **12 of 23
targeted, 11 unmeasured.** The kill count was the least informative number in the run.

## 2 · One of the eleven was a defect in the suite, not a missing row

**AC5 carries L4's *"No lockout timers"* and was measuring nothing.** It asserted
`outcome.text.length > 20`, which passes on the form's own heading and field labels **whether or not the
outcome ever arrived**. TR-T58-5 defers the acknowledgement behind a `setTimeout` — precisely the regression
L4 forbids — and killed only the acknowledgement case, **not one AC5 case across three surfaces.**

Each surface now carries its own **outcome marker**: the acknowledged heading for the two forms, the
server's sentence for register, which stays on the form.

> T41's phase-11 lesson was *sameness is not correctness*. This is its sibling: **presence of text is not
> presence of the outcome.**

## 3 · The rest was a mirror-surface blind spot

Every row aimed at `reset/request` left its `resend-verification` twin unmeasured — the second surface was
riding on the first's reputation. A suite over three surfaces needs rows on more than one of them.

| Added | Closes |
|---|---|
| TR-T58-12, TR-T58-13 | RESEND's equivalence, AC1b and AC5 arms — direct mirrors of rows 1 and 5 |
| TR-T58-14 | register's **redirect target** varying by state — AC1's register arm |
| TR-T58-15 | a `SURFACES` row renamed, silently shrinking the claim to two surfaces |
| TR-T58-16 | `SURFACES` gaining a **token-state** surface — AC8's T59 boundary |
| TR-T58-17 | an endpoint gaining a `423` — AC3's **first** case, which the enum row never reached |
| TR-T58-18, TR-T58-19 | AC5's control, and a state sentence in `auth.yaml` breaking the AC3/AC9 pairing |

TR-T58-18 and 19 exist because T56 excused two "record" cases as unreachable by any production mutant and a
reviewer found a stale header behind one of them. Both of these were plainly reachable.

## 4 · Four failed attempts on one row, and the check that would have prevented all of them

TR-T58-17 took four tries. The harness refused twice and Python caught the third:

1. the anchor matched **2 times** — `/accounts/password-reset-request` and `/accounts/resend-verification`
   have byte-identical `responses` blocks;
2. re-anchored on the schema `$ref` with a **guessed indentation** — 16 spaces where the file has 14 — and
   matched **0 times**;
3. a quote-swapping edit **corrupted the string literal** it was meant to fix, so the tuple lost an element;
4. and row 19 then hit the same class of error: `description: >` is a **folded block scalar**, so the text
   sits on the next line and `description: Always…` does not exist as a contiguous string.

**The refusals are the machinery working**, and its own message says why the guard exists:

> *Each would print BROKEN, which is NOT a survivor, so the run would still end `survivors: none` and the
> score would be overstated by exactly this many.*

Before the final run I loaded the harness and asserted **every** mutant's anchor matches its file exactly
once. It came back clean, cost one line, and would have prevented all four attempts. **Derive anchors from
the file; never type one from memory.**

## 5 · Rows

All 19 `KILLED/own`. The three worth naming:

- **TR-T58-2** suppresses register's server sentence — the well-meant change a later task would make — and
  kills **AC9**, which is the whole reason the leak was written down as a passing case.
- **TR-T58-6 / TR-T58-7** break AC4's two halves separately. Phase 4 rejected Kimi's finding 8 on exactly
  this point; one row would have left the correction unmeasured.
- **TR-T58-4** collapses the fifth fixture into the fourth, killing the distinctness gate every equivalence
  in the suite depends on — Kimi's F2 objection to T29, made executable.

## 6 · Production code

**Unchanged.** `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml` because three rows mutate
the contract; the tree is clean and every mutant reverted.

**Phase 7 complete.**
