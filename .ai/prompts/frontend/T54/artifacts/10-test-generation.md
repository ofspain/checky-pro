<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T54 · Phase 10 — Test Generation

| | |
|---|---|
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-harness.py`, `10-mutation-run.txt` |

| | |
|---|---|
| **Whole suite** | **2213 / 2213** — unchanged, because F6 added **assertions**, not cases |
| **`tsc --noEmit` / `oxlint src`** | exit 0 / exit 0 |
| **Harness** | **10/10 regressions killed**, 1 canary, **0 survivors**, **0 broken**, **0 disagreements** |
| **Production files changed** | **none** |

---

## 1 · F6 — the two vacuous cases, and the measurement that proves the fix

Phase 9 found that `names no reason for the failure` and `renders the token nowhere` both **survived the
canary**: TR74 replaces the failure state with the **form**, and a form contains neither a reason word nor a
token, so both cases passed on a screen that was never in the failure state.

Each now asserts the failure message **is present** before asserting what is absent.

**The proof is the canary's kill count, not the reasoning:**

| | Kills |
|---|---|
| TR74 in Phase 7 | **18** |
| TR74 in Phase 10 | **20** — and the two new names are exactly `names no reason for the failure, whatever the status (L4)` and `renders the token nowhere in the failure state` |

**+2, and the right 2.** This is D-T54-3's lesson applied twice more: an absence and a sameness both need a
positive anchor beside them, or they pass on an empty screen.

## 2 · The three new rows

| Row | Kills | What it establishes |
|---|---|---|
| **TR75** a failure origin is **delayed** | **5**, across **3 files** | **see §3** |
| **TR76** an **empty** token counts as present | **1** — `renders the uniform failure for an EMPTY token` | the claim that empty **≡** missing. **Honest limit:** it kills the case by changing what *renders*; the row's `sent` assertion stays unmeasured, because a mutant that both submits an empty token *and* keeps the failure state is not a one-line edit |
| **TR77** the failure offers a **`<button>`** with **identical text** | **1** — `offers NO action on the failure` | AC9's other half. All nineteen text comparisons are **blind** to it, which is the isolation |

## 3 · TR75 closed F2 at both levels, and named its own inherited instrument

Phase 7's F2 said AC7's instrument *"lives entirely outside this task."* **TR75 shows that was half wrong.**

| Where | Cases | |
|---|---|---|
| **Inside** this task | **3** | `renders the uniform failure when the connection drops` · `renders byte-identical markup for all three failure origins` · T53's dropped-connection case. **`settle()` awaits two microtasks, so a 50 ms timer has not fired** — the delay is behaviourally visible here |
| **Outside** | **2** | `src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` — **the tree-wide timer scan itself**: `finds no timer outside the three permitted modules` (`:1576`) and `the permitted rows describe exactly the timers that exist, with no slack` (`:1583`) |

So AC7 is held **structurally** outside and **behaviourally** inside. The harness named only the three
own-file failures, because it prints `own_new` when a row is `own` — the other two were identified by reading
the file it listed.

## 4 · The first run was BROKEN on six rows, and the machinery is why that is in this artifact

The first Phase 10 run reported **4/10 killed, 6 BROKEN, 6 disagreements** — five of them rows that had
killed cleanly in Phase 7 with byte-identical anchors.

```
TR69  BROKEN  1933 of 2213 ran  -> 280 tests never ran: a file did not LOAD
TR70  BROKEN  2188 of 2213 ran  ->  25 tests never ran
TR71  BROKEN  1672 of 2213 ran  -> 541 tests never ran
```

**The "never ran" counts differ on every row — 280, 25, 541, 98, 181, 73.** A compile error fails identically
every time; this is **FU-T42-1**, the load-sensitive flake. Docker was down and no stray `vitest` process
existed; the load was ordinary editor processes plus the harness's own eleven full-suite runs.

**What matters is that nothing was scored.** Each row came back `BROKEN … nothing measured it`, and the
expectation table raised six disagreements rather than crediting a row that never ran. **This project scored
a BROKEN mutant as KILLED twice — T36 and T173 — and the guard added after those is what caught this.** The
re-run is clean: **10/10, 0 broken, 0 disagreements.**

## 5 · The full row set

| | |
|---|---|
| TR67 | hardcoded failure copy → **2** (both provenance cases) |
| TR68 | the catalogue names a cause → **3** (vocabulary, its guard, and the problem-document case whose needle now matches the screen's own copy) |
| TR69 | one status renders the form → **1** (the `429` row) |
| TR70 | focus skips the tokenless origin → **1** (the cross-origin case) |
| TR71 | the failure renders the token → **15** |
| TR72 | the failure offers a link → **1** |
| TR73 | the owning case renamed → **1** (T53's attribution pin) |
| TR75 | one origin delayed → **5** |
| TR76 | empty token counts as present → **1** |
| TR77 | the failure offers a button → **1** |
| TR74 | **canary**, failure renders the form → **20** |

**Six rows kill exactly one case.** The two survivors under the canary are now exactly the **non-rendering**
cases — the source scan and the pure control.

## 6 · Carried

**OQ-T53-5** (task 56) · OQ-T52-3 · FU-T52-1 · **FU-T43-2 — sixth copy** · OQ-T43-9 · FU-T49-1 ·
**FU-T42-1 reproduced here**, with its signature recorded.

---

**Phase 10 complete. Next is Phase 11 — Test Review (Kimi 2.7).**
