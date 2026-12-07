<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T72 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Harness** | `artifacts/07-mutation-harness.py` — 36th copy, machinery below `as_tuple` byte-identical to T71's |
| **Rows** | **68** (50 original + 14 `AUDIT` + 4 `GAP`), 2 canaries |

## 1 · Final result

| | |
|---|---|
| **Named suite** | 60 / 60 |
| **Whole suite** | 2659 / 2659, 57 files |
| `tsc --noEmit` | 0 |
| `oxlint src` | 0 |
| **Harness** | **68 / 68 killed**, 2 canaries killed, **0 survivors**, **0 broken**, **0 disagreements** |
| **Per-case** | 60 / 60 cases kill at least one row, all by this task's own suite |

It took **five passes**, and every finding across them was in my instruments or my own cases — **not one
was a defect in the implementation that the suite had missed**. That is worth stating plainly, because a
clean first pass would have been evidence of a weak table rather than of good code.

## 2 · What each pass found

### Pass 1 — 50 rows: 46 killed, **4 survivors including the canary**

**`TR-T72-50`, the canary, survived.** Deleting `arriveEnrolled`'s rendered assertion went unnoticed: the
driver then returns whatever the screen happened to render, so every negative claim in the file — *no
request left*, *no old code is on screen*, *the affordance is gone* — was satisfied by a screen that
rendered nothing. **A suite cannot notice that its own setup stopped checking.** `AC13b` now source-pins
both drivers' probes, which is the instrument T71's AC13 used for the same reason.

The other three were three different species of hole:

| Row | Species | What was missing |
|---|---|---|
| `TR-T72-17` | **a missing claim** | AC1's enrollment case lands on the enrollment *form*, so nothing covered the view one step later — where a confirmed enrollment has just handed over ten codes behind the acknowledgement gate. That view must not offer to destroy them. |
| `TR-T72-27` | **an unasserted value** | The retry case proved the form was still *there* and that a second submit left. It never read the fields, so a handler that wiped them passed. |
| `TR-T72-46` | **a case true before the action it tested** | The heading was already focused from the `'offering'` view and the `<h1>` is the same node re-rendered, so asserting focus was on it said nothing about the click. |

Three further rows were killed **only from outside**, which is not the same as being detected:
`TR-T72-19`, `-38` (five lines share one `id` and only one renders, so each arm must be checked where it
renders) and `-49` (this task added the census row, so a claim this task made should fail here too).

### Pass 2 — **the 64-row table ran as 50**

I appended the `AUDIT` rows **below the `__main__` guard**, so `main()` had already exited when those
statements executed. The summary said *49 killed + 1 survivor* and simply did not mention the other
fourteen. The preflight that answered "64" was a separate import, where the whole module runs before
anything is called.

**A row that never runs leaves no trace at all** — worse than a survivor, which at least prints. And I had
**staged the AC10 fix and never applied it**, so `TR-T72-46` survived a second time for the identical
reason. The canary died, confirming `AC13b` works.

### Pass 3 — 64 rows: 62 killed, 1 broken, 1 survivor

- **`TR-T72-57` was BROKEN, not clean.** One edit opened a second `<Form>` and never closed it, so the
  file did not parse: **2048 tests never ran** and the criterion went unmeasured behind a verdict that is
  not a survivor. `TR-T71-35` taught this exact lesson one task earlier. Now a balanced two-edit mutation.
- **`TR-T72-19` was my row's fault, over one word.** It guards with `if (body?.recoveryCodes)` and the case
  fed it `recoveryCodes: []` — **an empty array is truthy**, so the guard passed and the array was replaced
  anyway. The row described a bug the mutation did not cause on that input. Only an *absent key* separates
  a guarded assignment from an unguarded one, so the case now drives both shapes.
- **`TR-T72-63` survived because the case read the copy from the catalogue it mutates.** Both sides of the
  comparison moved together, so "the live region contains `en.mfa.regenerateNotEnrolledMessage`" passed
  against the exact *"please try again"* copy `FU-T71-1` records as wrong. Now pinned as a **property**:
  say the protection is off, say what to do instead, never invite a retry that cannot succeed.
- **`TR-T72-60` survived a pin on a string appearing three times** in T70 — the apply case, the
  both-directions pin and the citation case — so deleting one block left the others. Anchored on the
  deleted assertion's own message. *A name is not a selector when the name appears more than once.*

### Pass 4 — 64 rows: **64 killed, 0 survivors, 0 broken, 0 disagreements**

Clean. And then the per-case audit showed **4 of 60 cases had never killed anything**: AC1's three
affordance claims and AC13b's form-driver pin. **A clean scoreboard cannot answer "is every case
measured?"**, which is the only question that finds a vacuous case.

### Pass 5 — the 4 `GAP` rows: all killed by this suite

`TR-T72-65` deletes the affordance outright (R13 unreachable from the application), `-66` offers it on the
enrollment states, `-67` leaves it on screen beside the fields it would clear, and **`-68` is a second
canary** stripping `openRegenerateForm`'s three probes — because every AC2 refusal would then be measured
against a screen with no fields, and *"no request left"* is trivially true of one.

## 3 · The row families

| Rows | Aim |
|---|---|
| 1–9 | the call leaves without both credentials (R13's "before") |
| 10–12 | path, method, stream and body shape |
| 13–15 | one request per action — and here a second request mints a **third** set, so the codes being copied stop working |
| 16–17, 65–67 | where the action is offered, and where it must not be |
| 18–21 | the old set survives |
| 22–24 | the gate and the copy outcome carry over |
| 25–27, 64 | the credentials linger, or are lost when they are needed |
| 28–33 | the outcome is misread — including the 400 read by status rather than type |
| 34–39 | what the screen says, and what the catalogue scans can see |
| 40–43 | **the enrollment state is reused** — the design Phase 3 handed this task |
| 44–46 | focus |
| 47, 54 | both halves of `isFinal401` |
| 48–49, 51–53, 55–63 | the instruments, the budgets, and the predecessors |
| 50, 68 | the two canaries |

## 4 · Carried, not fixed

`FU-T43-2` (the twelfth shim), `FU-T71-1` (T71's own 404 reads "try again"), T67's render-value guard in
`confirm` and its `F6`, the stale `spec/` markers (R11–R13 "Blocked on Q1"; `design.md:127-129`).

## 5 · One thing recorded rather than explained

**A single whole-suite run of five failed one case I could not name or reproduce** in seven subsequent
runs, including four clean 2659/2659 passes and five clean named-suite runs. It is recorded here rather
than explained away. The harness refuses to run on a dirty baseline and excludes baseline-failing cases
from attribution, so a recurrence cannot be mistaken for a kill — but it is unexplained, and that is the
honest state of it.

## 6 · A claim of mine that was too strong

Grepping `spec/frontend/tasks.md` — **not a test** — showed **two later tasks name MFA**:

- `:139` **T73** `privilegedBootstrapPathEnrollsWithoutEnrollmentHint`, which **exercises this very
  screen**: `design.md:31` calls the bootstrap path *"the SPA's own wizard"*.
- `:143` **T74** `apiKeyCreationRejectedWithoutMfaShowsFixedCopy`, an API-key screen reading whether MFA
  is confirmed.

Neither owns a word or an endpoint here, so T70's empty union table stands. What did not stand was the
wording: *"the MFA sequence is over"* and *"nothing after T72 for the screen to reach into"* are
falsifiable with one grep. Three files now assert the narrower true thing — **no later task owns words on
this screen** — and T70's citation case pins both verification names against the spec.

**Ready for Phase 8.**
