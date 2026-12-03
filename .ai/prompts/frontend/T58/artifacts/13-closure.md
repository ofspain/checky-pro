<!-- MODEL: Claude Opus 5 — Phase 13 (Closure). -->

# frontend · T58 · Phase 13 — Closure

| | |
|---|---|
| **Task** | **T58 — Identical across account states** (R30, L4) |
| **Suite** | `accountStatesProduceIdenticalOutcomesOnPublicForms` |
| **Status** | **CLOSED — PASS** (2026-12-03) |

```
named suite       23 / 23
whole suite     2314 / 2314   (49 files)
tsc / oxlint       0 / 0
harness         18/18 killed · canary kills 8 · 0 survivors · 0 broken · 0 disagreements
coverage        23 of 23 targeted - nothing excused
production      UNCHANGED
```

---

## 1 · What the task found

The spec's verification name was **already taken**: `identityErrorsIndistinguishableAcrossAccountStates`
is T29's 46-case suite. Two tasks name it, and the difference is the work — T29 is surface-scoped and cites
R10/R30; **T58 cites L4**, which extends the duty to *"every public or self-service surface."* T29's
behavioural half is the OAuth callback; its AC6–AC9 scans were already tree-wide and are **cited**, not
re-run.

**The five states are unobservable by contract.** Measured from `auth.yaml`: no public identity endpoint
declares a state-distinguishing answer, and `ProblemDetail.type` admits exactly two non-state values. So the
claim is sharp — *the server cannot tell the SPA which state an account is in, and the SPA would not leak it
even if a response carried one.*

## 2 · The three surfaces are uniform for two different reasons

`reset/request` and `resend-verification` are uniform **by not looking** — a zero-argument settle handler —
which AC1b pins because it is an accident one refactor away from ending. `register` reads the response,
because T56 made it render the server's sentence.

**So AC1 could not claim the same thing of all three**, and **AC9 asserts a leak exists on purpose.** Your
decision was to trust the server and pin the contract; writing it as a *passing* case was the only honest
option, because omitting it leaves the decision as prose and asserting the opposite is a production change
nobody approved. **A future reversal breaks AC9** — which is the signal the next task needs.

## 3 · What the instruments cost

**Two identical vacuities, one task.** AC5 and then AC1 both asserted the render was *non-trivial* rather
than that it *reached the outcome*; `text.length > 20` passes on a form's own heading and labels. The first
was caught by the harness, the second by checking a reviewer's incorrect description of my own canary. A
lesson learned on one instrument has to be applied in the same pass to every instrument sharing its shape.

**A 10/10 kill count that was half-measured.** The first harness pass killed every row and covered 12 of 23
cases. Every row aimed at `reset/request` left its `resend-verification` twin riding on the first's
reputation.

**Four failed attempts on one anchor** — a duplicate match, a guessed indentation, a quote-swap that
corrupted the literal it was fixing, and a folded YAML block scalar. The harness refused twice rather than
scoring `BROKEN` as a non-survivor. Asserting every anchor matches exactly once costs one line and would
have prevented all four.

**And one failed assertion was better than its replacement would have been.** AC6's crude version forbade
`admin` in `routes.tsx` and failed: the path is already listed as **session-requiring with no screen
attached**. L4's carve-out is **pre-declared but inert**, which is a more precise finding than "absent".

## 4 · Resolved

| | |
|---|---|
| **OQ-T58-1** | suite named `accountStatesProduceIdenticalOutcomesOnPublicForms`; the §8 ambiguity recorded as a spec finding, not edited |
| **OQ-T58-2** | R30/L4 timing: L4 is `[ALL]` platform-wide, R30 the SPA's slice; T29 owns the SPA half (AC5/AC6) |
| **OQ-T58-3** | T58 and T59 own separate instruments; T59 may cite T58 |
| **OQ-T58-4** | out-of-contract hostile fixtures are legitimate, labelled as such, with AC3 pinning the contract separately |
| **L4 / D-033** | the ADMIN carve-out has no SPA surface; AC6 pins that it stays inert |

## 5 · Carried forward

- **Spec finding A** — `package.md` §8 maps one verification name to R30 for both T29 and T58.
- **Spec finding B** — T29's AC4 `describe` title (*"no failure screen carries a class or an inline
  style"*) contradicts its body, which has required styling to **exist** since T173 landed.
- **T59** is next on R30: bad, expired and used tokens on `verify` and `reset`.
- `OQ-T57-3`, `OQ-T57-4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T43-2`, `FU-T42-1`, `FU-T56-1` — unchanged.

**T58 is CLOSED — PASS.**
