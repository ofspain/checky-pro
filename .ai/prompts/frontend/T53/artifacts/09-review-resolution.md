<!-- MODEL: Human Approval — Phase 9 (Review Resolution). -->

# frontend · T53 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/08-independent-review.md` |
| **Produces** | `artifacts/09-review-resolution.md` |

Kimi verified independently — **28/28** in the affected suites, **2193/2193** whole, **8/8 killed**, no
survivors, no disagreements. **Eleven findings: seven positive, three Minor, one Observation.** Every one of
the six line citations I checked lands exactly on what it claims.

---

## The thing worth saying first: **Kimi found no gap the self-review had not already named**

| Kimi | Already stated in Phase 7 |
|---|---|
| **I8** — AC7/AC8 have controls but no mutants | **F4**, named *"the sharpest missing row"* |
| **I9** — AC2, AC3's StrictMode clause and AC9 unmutated | **F4** |
| **I10** — the canary is too narrow | **F3** |

That is a first in this pipeline, and it cuts both ways. The charitable reading is that F3/F4 named each gap
**with its mechanism**, which makes confirmation cheap. The uncharitable one is that a review consuming only
the self-review will tend to ratify its agenda — and `FU-T49-1` already records the structural cause:
`.ai/generate.py:301` hands each phase only the **previous** artifact.

**So the real test of this round is Phase 11**, which sees the *new* cases rather than my account of them. I
am not treating the agreement as evidence that nothing else is wrong.

## I8 — **ACCEPTED, and first.** The controls must be made load-bearing

A control proves a column *can* move; only a mutant proves it **carries information** — which is exactly what
T52's TR51 established, where the window half turned out to see a leak the router half is blind to. Two rows:
one leaking a credential into storage, one into the URL.

## I9 — **ACCEPTED, all three.** Kimi's priority ordering is right

AC2, AC3's StrictMode clause and AC9 are asserted directly, so they are lower risk than I8 — but *unmutated*
and *measured* are different words. Three rows: attach a bearer, submit twice under `StrictMode`, render the
token.

**AC3's row matters more than its severity suggests.** Its case had its *reason* restated at D-T53-4 — it
measures one click producing one request, not an effect guard — and **a restated reason with no mutant is a
claim about what a case covers, not a measurement of it.**

## I10 — **ACCEPTED.** The canary is replaced, not widened

TR60 suppresses the success branch only, so twenty-three cases pass. A canary's whole job is to fail if the
suite has stopped seeing the screen, and this one answers that question for one path. **Replaced** with a
mutant that blanks the screen outright.

## I5 — noted, and its recommendation is already satisfied

Kimi asks that the one-row explanation be *"preserved so a future reader does not re-add a vacuous row."* It
is in the row's own `why`, which states the mechanism (the scan reads source; `type="password"` lives in the
primitive's file) **and** records that two earlier phases of this task predicted two rows.

## I1 – I4, I6, I7, I11 — confirmed, no action

The screen; D-T53-1 and D-T53-2 proven load-bearing by TR56/TR57; the route and catalogue; the measured
ten-file list; the vocabulary as AC5's only instrument; provenance at both ends; the minimal failure state
that T54 owns.

---

## Phase 10's work

| | |
|---|---|
| **1** | **TR61 / TR62** — leak the token or password into **storage** and into the **URL**, making AC7/AC8's controls load-bearing |
| **2** | **TR63** — replace the canary with one that blanks the screen |
| **3** | **TR64 / TR65 / TR66** — attach a bearer (AC2), double-submit under `StrictMode` (AC3), render the token (AC9) |

**No production change is expected.** If one proves necessary, that is a finding, not a tidy-up.

**Carried:** **OQ-T53-5** (R4 vs R17 on a non-`204` — for the owner) · OQ-T52-3 · FU-T52-1 · FU-T43-2 (fifth
copy) · OQ-T43-9 · **FU-T49-1** (each phase sees only the previous artifact).

---

**Phase 9 complete. Next is Phase 10 — Test Generation.**
