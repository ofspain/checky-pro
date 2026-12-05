<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T70 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this file |

**Thirty-fourth copy of the machinery** (`OQ-T32-4`). **42 rows**, one of them a canary.

**Seven instrument defects, none of them found by reading code.** Five runs printed a clean headline while
something was wrong — and **the fourth printed `34/34 killed, 0 survivors, 0 broken, 0 disagreements` while
seven of the suite's thirty-seven cases were measured by nothing at all.**

---

## 1 · What the table is aimed at

A gate is the easiest thing in this package to build so that it *looks* built. Four failure shapes:

| shape | rows |
|---|---|
| **the gate does not gate** — pre-ticked, or the affordance rendered unconditionally | 1, 2 |
| **the gate is one-way** — ticking reveals, unticking does not withhold, so the acknowledgement is an *action* rather than the *state* R11's "explicit" asks for | 3, 4 |
| **the gate costs the visitor the codes** — acknowledging or copying clears the list, irreversibly | 5, 6 |
| **the copy control lies** — one code, ten writes, the rendered DOM, or success reported for a write that rejected or an API that is not there | 9–18 |

The fourth family is the reason building the clipboard was worth it: **one task ago every one of those rows
would have been unkillable**, because jsdom has no `navigator.clipboard` and T69 could only scan for a call.

## 2 · Six defects the harness found

### 2.1 `TR-T70-13` survived — success reported before the promise settles

`setCopyOutcome('copied')` **before** the write resolves, and **every case passed**: the rejection arm then
overwrites the state, so the final render is identical. The lie exists only in the window between the click
and the settle.

The new case is the one that deliberately **does not settle** — a synchronous `act` flushes the click's own
update and leaves the clipboard microtask unrun. **It matters beyond the mutant:** a real write can sit
behind a permissions prompt, and *"Your recovery codes were copied."* shown while that prompt is open is a
sentence the visitor acts on — they navigate away — before it is true.

### 2.2 `TR-T70-23` survived — the same defect I had fixed one case earlier

`TR-T70-21` was written into the table *because* it had nothing to kill: every case compared the rendered
acknowledgement label against `en.mfa.recoveryCodesAcknowledgeLabel`, so a catalogue edit moves **both
sides**. I added a claim about the words — and then `TR-T70-23` relabelled the **onward link** `'Finish'`
and survived, because the lesson had been applied to one of the two strings a reader acts on and not the
other.

`'Finish'` is the mutation that matters: the enrollment finished when the server confirmed it, *before*
these codes were rendered. A control claiming to complete something already complete invites the belief
that it is the save — and therefore that the codes can be fetched again.

### 2.3 `TR-T70-24` survived — the primitive seizes focus and the screen takes it back

`autoFocus` on the `<input>` inside `Checkbox`. The box **does** steal focus on mount; the heading effect
takes it back on the same commit, so by the time any case looks, `document.activeElement` is correct. **The
theft is real and invisible at rest** — a screen reader announces the box, then the heading.

Only a source claim can see it, and it is also a layer claim: *whose* focus it is belongs to the screen,
exactly as `role` and `type` do (rule 2). A primitive that focuses itself has taken a decision no consumer
can undo. The scan now covers both files.

### 2.4 `TR-T70-33` survived — AC14 was pinning a case **title**

The row gutted T69's tree-wide clipboard sweep while leaving its case name in place, and AC14's cross-check
was `.toMatch(/permits exactly one clipboard caller/)` — the **title**. **A title is a promise; the
assertion is the instrument.** The pin is the assertion now, over the stripped source so T69's own prose
about the narrowing cannot satisfy it.

### 2.5 `TR-T70-30` printed `BROKEN` for a real kill — and the heuristic has a second cause

`BROKEN  2541 of 2542 ran -> a file did not LOAD`. **It had loaded.** The census suite has
`it.each(PRIMITIVES)` at its line 815, so deleting a primitive deletes **one test**. The machinery's rule —
*a dropped total means a file failed to collect* — has a second cause nobody in this lineage had met: **a
table-driven case whose table shrank.**

The row is a **rename** now (`'Chekbox'`), which keeps the count identical and the kill real. The heuristic
is left as it is, deliberately: it is right about the dangerous case, and a row that changes the test count
is a row that should be rewritten rather than a guard that should be loosened.

### 2.6 `TR-T70-30` then came back `KILLED/inherited` — a file-scoped needle, for the fourth time

The rename was caught by the census suite and **not** by T70's own AC17, whose needle `/'Checkbox',/`
matched the `FOCUSABLE` list further down the same file — a list **T70 had just added**. A file-scoped
needle for a claim about one list: the fourth instance of that class in this task alone (T66/T67's clipboard
bans, T68's `useState(false)`, T70's own union pin parsing T66's off-origin scan). **The kill count could
not see it. Only the own/inherited column could.** The pin is sliced to `const PRIMITIVES = [` now.

### 2.7 `TR-T70-42` survived — a citation check that counts is not a citation check

The row cites `T99` where the table means `T71`. AC12's check asserted only that a line beginning `99. `
exists in `tasks.md` — **and it does**: task 99 is `invoiceAmountRenderedAsDecimalStringOnly`. A citation
check that *counts* rather than *reads* accepts any number the spec happens to have.

Each row now carries the **verification name** the spec gives its task — the identifier `package.md` keys on
— checked against the line for its own number, plus the structural claim that every cited task is numbered
**after** T70. T68's AC14 learned the same lesson when it caught three verification names written from
memory incorrectly.

## 3 · And mutating the primitive found a census site nothing made it join

`TR-T70-29` (shrinking the box below 24px) was expected `own` and came back `inherited`, which is the
**right** answer: the design-system suite's per-primitive utility table already asserts the rendered
`className`, and a second copy in T70 would be the decoration this project calls *"nothing asserts this vs
HERE"*. AC17 cites that row by name instead, and the expectation is `inherited` on purpose.

**But reading which case objected found `FOCUSABLE`** — the list that pins every focusable primitive's
visible focus ring. It is **hardcoded with no pin against `PRIMITIVES`**, so a focusable control could be
added to the layer with no ring and nothing would say so. Every other census site a new primitive trips is a
count or a set equality and goes red on arrival; this one is silent.

It is derived now, with **one argued exemption**: `Heading`, which is focused programmatically on every
route change, so a ring would box the heading of every screen the visitor ever reaches — including with a
mouse. `FocusHolder` has the same `tabIndex={-1}` and *does* owe a ring, because being *put* somewhere
deliberately is its whole contract. The exemption table is exact in both directions.

**That is the sixteenth census site in this task, and the first that is not a number.**

## 4 · The per-case audit, which is why there are 42 rows and not 35

**At `34/34 killed, canary killed, 0 survivors, 0 broken, 0 disagreements`, seven of thirty-seven cases
were targeted by no row:**

| case | row added |
|---|---|
| `registers no unload handler of any kind` | **36** — a `beforeunload` listener |
| `treats leaving as leaving, not as an acknowledgement` | **37** — a cleanup that records on unmount |
| `leaves no submit control on screen after confirmation` | **38** — the copy control as a `SubmitButton` |
| `uses fixtures shaped like real recovery codes…` | **39** — short, speakable fixtures with no confusables |
| `states the limits in the header…` | **40** — the deliberateness-device limit deleted |
| `cites R11's clause as it is actually worded…` | **41** — the quote removed from the header |
| `cites later tasks that still exist and are still unbuilt` | **42** — a row citing `T99` |

**Every one of the seven was targetable**, which is the only way to tell a case that is *hard to mutate*
from a case that *asserts nothing*. Row 36 is the sharpest omission: the suite's whole argument for refusing
`beforeunload` sat in a case nothing had tried to break. **And one of the seven new rows then found a
defect of its own** — §2.7 — which is the argument for the audit in one line: the seven rows were added to
close a measurement gap, and closing it immediately found a weak instrument.

## 5 · The rows that exist because the table found something

| row | |
|---|---|
| `TR-T70-8` | the **relative `to="account"`** the suite caught in this task's own implementation — `/app/account/mfa/account`, a route that does not exist, reached from the one screen whose content cannot be recovered |
| `TR-T70-21` | the acknowledgement label, which had **nothing to kill** when written |
| `TR-T70-31` | a later-task needle put **back** into T66's list — the row that makes AC12's union a real instrument, since `FU-T68-2` was opened because `TR-T68-27` deleted a needle from one of three lists and **survived** |
| `TR-T70-32` | **the canary:** the driver stops asserting the codes and the gate rendered. Nothing about the application changes and every negative claim in the file becomes free. `TR-T69-18` is why it is pinned by source |

## 6 · Result

| | |
|---|---|
| **Named suite** | **37 / 37** |
| **Whole suite** | **2545 / 2545**, 55 files |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| **Harness** | **41 / 41 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |
| **per-case coverage** | **37 / 37 cases targeted by at least one row** |

Forty of the forty-one kills are `own`. The one `inherited` is `TR-T70-29`, **predicted inherited** for the
reason in §3: the census suite owns the rendered utilities and a second copy here would be decoration.

`07-mutation-run.txt` holds the full run.

### What a reader should not conclude from a clean run

Every verdict above is a statement about the INSTRUMENTS, not about the feature. In particular:

- **No test here proves the visitor saved anything.** The acknowledgement is a claim they make, and no
  software can check it. What is measured is that the claim is theirs, explicit, and revocable.
- **Nothing reads the clipboard back.** After `writeText` resolves the data belongs to the operating
  system; every clipboard row observes the CALL.
- **The gate is not a barrier and is not meant to be.** It withholds the way onward, not the URL bar.

**Phase 7 complete. Phase 8 is Kimi's.**
