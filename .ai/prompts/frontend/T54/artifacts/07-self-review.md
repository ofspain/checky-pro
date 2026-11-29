<!-- MODEL: Claude Opus 5 — Phase 7 (Self-Review). -->

# frontend · T54 · Phase 7 — Self-Review

| | |
|---|---|
| **Consumes** | `artifacts/06-implementation.md` |
| **Produces** | `artifacts/07-self-review.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |

| | |
|---|---|
| **Whole suite** | **2213 / 2213**, baseline asserted by the harness as `0 failed of 2213, exit 0` |
| **`tsc --noEmit` / `oxlint src`** | exit 0 / exit 0 |
| **Harness** | **7/7 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

---

## 1 · The two rows that carry the task both measured what they claimed

| Row | Kills | Which |
|---|---|---|
| **TR69** — a `429` renders the form | **1** | `renders the uniform failure for every status - 429` |
| **TR70** — focus skips the tokenless origin | **1** | `renders byte-identical markup for all three failure origins, and none of them is empty` |

**TR69 is the answer to "is the loop nine measurements or one assertion written nine times?"** It moved one
status and exactly one row died. The other eight stayed green, so each row carries its own information.

**TR70 is why AC4 compares the focus target and not just the markup.** It leaves every text assertion in the
suite true — all nine loop rows, all four origin rows, the problem document — and kills only the cross-origin
case. **A mutant that had killed the text cases too would have proved nothing about AC4 specifically.**

## 2 · The rest

| Row | Kills | Note |
|---|---|---|
| **TR67** hardcoded failure copy | 2 | both provenance cases, T53's and T54's — they scan the same screen, so this is expected, not duplication |
| **TR68** the catalogue names a cause | **3** | **see F1** |
| **TR71** the failure renders the token | 15 | AC6 plus every text comparison — the token is *on screen*, so breadth is correct here |
| **TR72** the failure offers a link | **1** | `offers NO action on the failure` — **OQ-T54-1's decision is now load-bearing** |
| **TR73** the owning case renamed | **1** | the attribution pin in T53's suite fires, so the rewrite is not decoration |
| **TR74** canary, failure renders the form | 18 | **the two survivors are exactly the source scans** — provenance and the control/guard, neither of which renders |

## 3 · Findings

### F1 · The problem-document case is **not independent of the catalogue** — and the guard is what says so

**Severity: Observation, by design.** TR68 changes the catalogue sentence to *"This reset link has
expired."* and kills **three** cases, not two. The third is `shows none of the server problem document`,
whose leak list contains `expired` — so the needle now matches **the screen's own copy**.

**This is T52's needle-in-the-haystack false positive, arriving as a kill instead of a bug**, and it is
caught: the third case to die is the **guard**, which asserts no needle is part of `failureMessage`. So a
reader of this failure is told which of the two things happened. **Without the guard, TR68 would look like a
leak from the server.** Recorded so no later task "simplifies" the guard away.

### F2 · AC7 has no row of its own

**Severity: Minor.** *"No artificial delay on any failure path"* is inherited from the tree-wide timer scan.
No row here adds a `setTimeout` to one origin. **A Phase 10 row should** — it is the only AC whose instrument
lives entirely outside this task.

### F3 · The empty-token case has no mutant

**Severity: Minor.** It asserts a `?token=` arrival **sends nothing**. No row makes the screen submit an
empty token, so that assertion is unmeasured. **TR74 kills it**, but only because the whole failure branch
went — which says nothing about the request.

### F4 · AC9's `<button>` half is unmeasured

**Severity: Minor.** TR72 adds a `<TextLink>`, so only the `<a>` half fires. A row adding a `<button>` — the
other shape an action takes, and the one the form already uses — would close it.

### F5 · Only one of the loop's nine rows has a dedicated mutant

**Severity: Observation.** TR69 proves the **mechanism** is per-status, and each row is a separate `it` that
fails independently. I am not adding eight more mutants for the other statuses: that would measure the
loop's `for`, not the screen. **Stated plainly so the 9/9 is not read as nine mutants.**

## 4 · What I checked and found sound

The suite mounts the **real route table** at `/app`, so no case can pass on an unreachable screen · provenance
reads source through `withoutComments`, after T52's two cases that matched their own header comments · the
problem-document fixture names two of the four reasons the backend promises never to distinguish **and**
carries an address · the vocabulary's control pairs each needle with a violation sentence written for it ·
the cross-origin case asserts **three** things, and TR74's 18 kills confirm a blank failure branch cannot
leave it green · T53's suite still reports **24** cases.

## 5 · Carried

**OQ-T53-5** (task 56) · OQ-T52-3 · FU-T52-1 · **FU-T43-2 — sixth copy** · OQ-T43-9 · FU-T49-1.

---

**Phase 7 complete. Next is Phase 8 — Independent Review (Kimi 2.7).**
