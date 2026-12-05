<!-- MODEL: Claude Opus 5 — Phase 7 (Self-Review & Mutation Harness). -->

# frontend · T68 · Phase 7 — Self-Review and Mutation Harness

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-mutation-harness.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |

| | |
|---|---|
| **Named suite** | 47 / 47 (37 logical cases) |
| **Whole suite** | **2479 / 2479**, 53 files |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | **31 / 31 regressions killed**, canary killed, **0 survivors**, **0 broken**, 1 disagreement (stronger than claimed) |
| **Per-case targeted coverage** | **36 / 37**, one argued exemption |

---

## 1 · The headline number was wrong twice before it was right, and neither time looked wrong

This task ran the harness five times. The score printed `27/27 killed, 0 survivors` on two of those runs and
meant nothing on either. **Both failures were invisible in the summary line**, which is the entire argument
for the per-case audit.

### Run 1 — `27/27 killed`, and the tree contained a mutant I had committed myself

The harness was running in the background when I ran `git add -A && git commit`. `TR-T68-5` was live at
that instant and went into commit `79780514`, and was pushed:

```diff
-  setStatus(response.ok ? 'confirmed' : 'failure');
+  setStatus(response.ok && (body?.recoveryCodes?.length ?? 0) > 0 ? 'confirmed' : 'failure');
```

That is the row making an empty-codes `200` report a **failed** enrollment — the exact defect this task
exists to prevent.

**The damage compounds, and that is the part worth keeping.** `revert()` is `git checkout --`, which
restores the *committed* state, so from that moment every revert **restored** the mutant instead of
removing it. The baseline had been captured clean, so nothing looked amiss: all 27 rows reported the same
three AC6 cases as new failures and the table printed a perfect score. The harness has a `dirty()` guard
for a leftover mutant at startup; nothing can defend it against the operator committing one mid-run.

**And I misdiagnosed it twice before looking at the render.** Seven cases in T67's suite went red and I
read it as a timing regression — T68 made the settle handler `async`, so a fixed `await settle(); await
settle();` looked one tick short. I wrote a helper. It did not fix them. I wrote a better helper. It did
not fix them either. Dumping `container.textContent` showed the mutated behaviour immediately. Two rounds
of blaming the instrument before reading the output.

### Run 5 — `27/27 killed`, and five of 37 cases were measured by nothing

| | |
|---|---|
| rows killed | 27 / 27 |
| survivors | none |
| **cases targeted by no row** | **5 of 37** |

A kill count answers *"did every row die?"*. It cannot answer *"is every case measured?"*, and only the
second question finds a case that is decoration. T67 ended its Phase 7 the same way — 27/27 with
seventeen untargeted cases — which is why this task audited from the start and still needed two more
rounds.

## 2 · What the honest runs found

### 2.1 · `TR-T68-23` survived, and it is the most important finding in the task

The row rewrites the one-time warning to *"Save these somewhere safe. You can always view them again
later."* **Every one of the 44 cases passed.** They all compare rendered text to
`en.mfa.recoveryCodesWarning`, so the mutation moves *both sides of every assertion together*. A catalogue
value can be assigned any sentence at all and set equality cannot see it.

The sentence is false in the direction that does the harm. `MfaService.confirm` persists only
`Hashing.sha256(rawCode)`; T72's regenerate mints a **different** set behind a password and a live code. Copy
promising a second look is an invitation not to save them — which is the whole of what `agents.md:58`
protects.

**D8 was the one decision nobody challenged in Phase 3, and nothing measured it until a mutant walked
through.** The new case forbids nine remedy phrasings **and** requires the warning to say this is the only
showing: a loop that merely forbids promises passes on a warning that says nothing at all.

### 2.2 · `TR-T68-27` survived: three tasks narrowed one scan and nobody watched the remainder

Deleting `/regenerate/i` from T66's forbidden list went unnoticed. T66 dropped two needles for T67, T67
dropped one for T68, **each leaving a comment rather than a check** — so a fourth task could have emptied
that scan a needle at a time. The new case pins the *remainder* in both predecessors, and the other
direction too, since a predecessor still forbidding `/recovery/i` would mean this task was never built.

It needed `stripComments` on its first run: both predecessors discuss that needle at length in the comments
explaining why they dropped it. **"Scans must strip comments" — in a scan whose subject is other files'
scans.**

### 2.3 · `TR-T68-6` cannot be killed behaviourally, and the reason is in my code

`codesMissing` is read in exactly one place, inside the `status === 'confirmed' ?` branch. Dropping
`status === 'confirmed' &&` from its derivation changes **nothing any render can observe** — the term is
structurally redundant with the render guard. It survived a behavioural case written specifically for it.

Its earlier `KILLED/inherited` verdicts came from a **timing-dependent control case in an unrelated
suite**, which is why the verdict moved between runs. I had been reading an accident as coverage.

The term is kept and pinned by source, on a narrow but real argument: the predicate is then true *on its
own*, so a later task reading `codesMissing` from a second render site inherits a correct value rather than
one that silently depends on where it is used. **A source pin is the only instrument that can protect a
claim with no observable effect.**

### 2.4 · `TR-T68-7`'s kill measures nothing, and is recorded rather than banked

The two cases that fail are `loginChallenge`'s permitted-**hit-count** scans, which move because the
mutated source spells `recoveryCodes` a different number of times. **A source-accounting kill for a
behavioural claim.**

No behavioural case can exist while D7 holds: keeping a stale array across a failure needs a success
followed by a failure, and D7 unmounts the form the moment the status is `confirmed`. What actually holds
the claim is `TR-T68-8`. I tried declaring the row unfalsifiable and that was wrong — a test really does
fail — so it stays `inherited` with the kill's worthlessness written down.

### 2.5 · A `BROKEN` verdict that was infrastructure, not a defect

`TR-T68-5` printed `BROKEN — 2358 of 2479 ran -> 121 tests never ran: a file did not LOAD`. Reproduced by
hand: **all 53 files load**, the row fails 12 tests across 3 files including this task's own, and re-run in
isolation it is `KILLED/own`. The 121 lost tests were a transient worker loss.

**That is a real limit of the heuristic, and it cuts the dangerous way.** `BROKEN` is *not* counted as
killed, and the rule `total < base_total` cannot distinguish *"a file failed to load, so nothing measured
this"* from *"a worker died"*. The first means a criterion is unmeasured; the second means nothing. **A
`BROKEN` row must be re-run before it is believed** — pessimistically that costs one run; optimistically it
would have cost this task a criterion it does measure.

## 3 · The four rows the audit demanded

Run 5's five untargeted cases produced four new rows, each the **sole witness** for the case it was written
for:

| Row | The defect | Sole witness for |
|---|---|---|
| `TR-T68-29` | the confirm is **re-sent on success** — the "make sure it went through" instinct, spending a one-shot transition twice | AC5's request-count case |
| `TR-T68-30` | a recovery code is put **in the catalogue** — in the bundle, in source control, and in every translation file that ever forks from it | AC11's no-codes-in-copy case |
| `TR-T68-31` | the screen wraps the primitive in its own layout `<div>` — entirely reasonable to whoever adds it | AC12's no-bare-element case |
| `TR-T68-32` | the codes are **POSTed to an off-origin "backup" service** — ten single-use credentials to someone else's host, in the one request nobody watches because the enrollment already succeeded | (shared) AC13 |

### The fifth gets an argued exemption, not a row it cannot have

AC14's first case asserts each later task's verification name against `spec/frontend/tasks.md`. Mutating it
means editing `spec/`, which `REVERT_PATHS` excludes and which this project forbids outright. T67 reached
the same conclusion for the same case. **The case is not decoration** — it caught three of four
verification names that I had recited from memory and got wrong.

## 4 · Twelve single-witness cases

The shape worth having: each subtle defect with exactly one honest owner.

`TR-T68-6` → the derivation pin · `TR-T68-8` → two absent-before-confirmation cases · `TR-T68-9` → the
persistence scan · `TR-T68-10` → the logging scan · `TR-T68-13` → the keying case · `TR-T68-19` → the
no-`className` case · `TR-T68-22` → the literal-sentence scan · `TR-T68-23` → the no-remedy case ·
`TR-T68-26` → the focus case · `TR-T68-27` → the predecessor-remainder case · `TR-T68-28` → the fixture
guard · plus `TR-T68-29/30/31`.

## 5 · Self-review findings

| # | Finding | Severity | Disposition |
|---|---|---|---|
| **F1** | `codesMissing`'s status term has no observable effect (§2.3) | low | **No change.** Kept and source-pinned; the argument is written at the pin |
| **F2** | `TR-T68-7`'s claim is unmeasurable while D7 holds (§2.4) | low | **No change.** Recorded; `TR-T68-8` holds the claim |
| **F3** | the harness prints without `flush=True`, so a backgrounded run shows no progress until it exits | low | **Fixed after the recorded run.** The only diff from the harness that produced `07-mutation-run.txt` is buffering; no row, anchor or scoring changed |
| **F4** | `BROKEN` conflates a load failure with a worker loss (§2.5) | medium | **Recorded, not fixed.** Changing the rule is a change to shared machinery in its 32nd copy; the operating rule — re-run a `BROKEN` row — is cheaper and safer |
| **F5** | nine copies of the typed-transport helper now (`FU-T43-2`) | low | **Carried.** Still open since T43 |
| **F6** | T67's **F6** stands: `WWW-Authenticate` is not CORS-safelisted, so D1 degrades silently on any cross-origin surface | medium | **Carried.** Not T68's to fix |

## 6 · What I would want a reviewer to attack

1. **D8's needle list is a judgement.** Nine phrasings plus a positive. A tenth way of promising a second
   look would pass. Is a list the right instrument, or should the warning be pinned verbatim?
2. **`reader` + `streams: true`** is the first such row in the census. I argue it satisfies the invariant
   rather than evading it (§1 of Phase 6). That argument should be attacked directly.
3. **The predecessor-remainder pin** asserts on *other suites' source text*. It is the third instrument in
   this package to do that, and each is a coupling that a legitimate refactor of those files will break.
4. **`TR-T68-32` is shared, not sole-witness.** Worth asking what else kills it and whether AC13's
   off-origin claim is measured by anything that would survive deleting its source scan.

**Phase 7 complete. Stopping at the Phase 8 gate.**
