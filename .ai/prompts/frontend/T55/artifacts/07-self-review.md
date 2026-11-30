<!-- MODEL: Claude Opus 5 — Phase 7 (Self-Review). -->

# frontend · T55 · Phase 7 — Self-Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/06-implementation.md` |
| **Produces** | `artifacts/07-self-review.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |

## Result

**10 / 10 regressions killed**, canary killed, **0 survivors**, **0 broken**, **1 disagreement (TR86)**.
Baseline `2238 / 2238`. Eleven rows, where the plan named eight and a canary.

---

## 1 · TR86's prediction was wrong, and the reason matters more than the row

The plan declared TR86 — *the failure names a reason* — **a survivor before it ran**, on the grounds that
the contract declares only a `204`, so no case could see the difference. **It killed two cases.**

The prediction confused two different claims. The contract gap is real: the *generated client* has no typed
access to a problem document, so the screen cannot read `CURRENT_PASSWORD_MISMATCH`. But TR86 does not
mutate the client — it mutates the **catalogue**, and the suite's reason-word vocabulary reads what the
screen renders, whichever sentence the catalogue now holds. The vocabulary case and its control both fired.

So: **the contract gap stands, and "no instrument exists" was false.** A screen that *did* name a reason —
by any route, including someone simply rewriting the catalogue sentence — is caught. That is a stronger
position than the freeze claimed, and OQ-T53-5 remains open for task 56 on its own merits rather than on
this one.

The declaration still did its job. An unexamined green table would have reported eleven kills and hidden
that a prediction about the suite's reach had been falsified.

## 2 · The expectation table called a falsified prediction "as expected"

The first run printed:

```
TR86   expected survivor      got KILLED/own       as expected
```

The table knew the labels `unfalsifiable` and `phase 10` as survivor-expectations but **not** `survivor`,
so the row fell through to the final `else`, whose body is `flag = "as expected"`. **An unrecognised
expectation silently read as agreement** — the one thing an expectation table exists not to do.

Both the instance and the class are fixed. `survivor` is now a known label, and the fall-through `else`
**raises** instead of passing:

> `TR##: unknown expectation '…' - the table would have called it 'as expected' without checking anything`

A typo in any future row now stops the run rather than producing a clean table. This is the twenty-fifth
copy of the machinery, and the hole had been there the whole time, reachable only by a label no earlier
task happened to use.

## 3 · Eight rows looked complete; a case-by-case audit found two unmeasured cases

The first run was 8/8 with no survivors and nothing broken. Cross-referencing the suite's declared `it()`
names against the names the run printed showed **two cases no row reached**:

- **AC1's gate half** — *"redirects to sign-in when the tab holds NO token"*. The half that makes the
  other half mean anything, and nothing was measuring it. **TR90** makes the gate admit a tokenless
  visitor; it kills that case.
- **AC11's control** — *"builds a NEW one after sign-out dropped the old"*. The control that stops the
  identity assertion from passing on a module that can only ever produce one object. **TR91** keeps the
  boundary across a reset; it kills that case alone.

**A kill count says nothing about which cases are measured.** That is T173's lesson arriving by a different
road: there, 16/16 mutants died and the visual contract was still unmeasured because no row touched it.

## 4 · TR91's first version did not compile, and scored as a kill

Its first form assigned `latestNavigate = navigate` inside a zero-argument function. `navigate` is not in
scope, so the mutant was a type error — and the harness recorded **KILLED/own**, with 69 failures of 2238
and `lintRejectsHandWrittenBackendFetch` (the tsc gate) among the files.

**The tell was the kill breadth, not the table.** A row aimed at one case that takes down 69 is measuring
the type checker. This is the **third** time this project has scored a broken mutant as a kill (T36, T173),
and the second time in two tasks that the harness's own bookkeeping needed correcting by hand.

## 5 · The two rows the plan said would carry the task

**TR85 (the boundary built per call) kills exactly one case** — *"hands the same boundary object to two
separate mounts"*. The isolation the plan asked for holds: AC11 is load-bearing, and nothing else in the
suite is accidentally depending on boundary identity.

**TR81 (the public client) kills exactly one case** — the bearer assertion. Everything else stays green,
because `createPublicAuthApi` sends the same request to the same path with the same body. That is precisely
why AC4 had to be its own case rather than a clause inside the request case.

## 6 · The canary's four survivors are the right four

TR89 (the screen renders nothing) kills **18 of 22** named cases. The survivors:

| Survivor | Why it legitimately survives |
|---|---|
| `asks for a stream, so nothing tries to read a 204…` | a source scan — reads the file, not the DOM |
| `holds no English of its own (L11)` | a source scan |
| `hands the same boundary object to two separate mounts` | calls `tabSessionBoundary` directly; no render |
| `CONTROL: the reason vocabulary catches a real violation` | a pure function over the catalogue |

Every case that looks at the rendered screen dies. No absence-only case survives the canary — the hole
T54 found, where a form has neither a reason word nor a token, is closed here by the positive anchor each
absence case asserts first.

## 7 · Carried unchanged

`OQ-T53-5` (the contract declares only `204`), `OQ-T55-5` (rate-limit notice unwired for the first
authenticated call), `FU-T43-2` (the sixth copy of the transport helper), `FU-T42-1`.

**Phase 7 complete.** No production code changed.
