<!-- MODEL: Claude Opus 5 — Phase 7 (Self-Review). -->

# frontend · T52 · Phase 7 — Self-Review

| | |
|---|---|
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-self-review.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |

```
baseline whole suite: 0 failed of 2167, exit 0
regressions: 6/7 killed   canary TR48 died   survivors: ['TR47']   broken: none
```

---

## F1 · TR42 is the row that makes AC4 mean something

A fifteen-arm byte comparison is the kind of instrument that can pass while measuring nothing. TR42 makes the
screen consult `response.ok` — the one change that would give R14's acknowledgement a second shape:

```
TR42  (2 failed)
  └ renders the IDENTICAL acknowledgement for all fifteen outcomes (AC4, R14)
  └ never reads the response, and says so in its source (AC5, AC7)
```

**Two independent instruments**, behavioural and source. The source scan matters because `response.ok` is how
this screen's sibling is *correctly* written, so the mistake is a plausible edit, not a vandal's.

## F2 · TR46 was stronger than I wrote, and the comment is corrected

I claimed nothing in the project measures timing directly, and that TR46 only showed the arm table was
delay-sensitive. **Measured: six kills across two files**, the second being the tree-wide timer scan:

```
× finds no timer outside the three permitted modules
× the permitted rows describe exactly the timers that exist, with no slack
```

So **this screen cannot acquire a timer without a named allow-list row.** `agents.md` bounds L4's timing
clause to *"the SPA's own rendering"*, and a screen with no timer cannot vary its rendering time by outcome —
that is close to a **proof of AC8**, not a sensitivity check. The harness comment was rewritten rather than
left flattering.

**This also completes Phase 5's prediction properly.** The plan predicted *"the timer scan needs no new
entry"* and was right, but that is the weak half: the strong half is that the scan **actively catches** a
timer this screen might gain.

## F3 · TR47 survived, exactly as predicted, and the gap is real

```
SURVIVED  TR47 the acknowledgement is hardcoded English instead of a catalogue lookup  (0 failed of 2167)
```

**Every assertion in the named suite compares the rendering to `en.passwordResetRequest.*`**, so a screen that
abandoned `t()` and hardcoded the same English satisfies all nineteen. **L11 requires catalogue-only strings
and nothing in this task holds it** — *provenance has two ends and the DOM sees neither* (T45).

It was written into the table **as an expected survivor** so the gap would be a measurement rather than a
note. **Phase 10 closes it**, and the row must then die.

## F4 · What the kills say about each instrument

| Row | Kills | Reading |
|---|---|---|
| **TR41** | 3, in **two** files | the behavioural arms **and** T175's scan — the scan is a real second instrument on a new screen, which is what it was built for |
| **TR43** | 2 | both failure-arm cases; the acknowledgement cases are correctly indifferent |
| **TR44** | 2 | the in-flight case **and** the stale-line case — `setStatus('submitting')` is load-bearing in two ways, which is why the screen's comment says not to delete it |
| **TR45** | 4 | including the exact-equality assertion on the heading. A `toContain` would have survived this |
| **TR48** CANARY | 4 | the instrument is not inert |

## F5 · Gaps for Phase 10

| | |
|---|---|
| **TR47 — provenance (the one that matters)** | nothing asserts the copy comes from the catalogue. A source case naming `t('passwordResetRequest.…')`, or a case driving a second locale, would close it |
| **AC6's URL half is weaker than its storage half** | the storage case has a **control proving the spy intercepts**; the URL case has none, and `window.location` in a memory-router suite is a column that may never move — the T175 lesson about a constant masquerading as evidence |
| **`FU-T52-1`, the flake** | the harness asserts a zero baseline; a flake can abort a run or be misattributed. It survived this run, but it is luck, not design |
| **No case proves the form is reachable by a visitor** | OQ-T52-3 says nothing links here. That is accepted, but nothing *pins* it either, so a later task could link to it and no instrument would notice the hole had closed |

## F6 · Carried open items

**OQ-T52-3**, **FU-T52-1**, **FU-T43-2** (fourth helper copy), **OQ-T43-9**.

---

**Phase 7 complete. Next is Phase 8 — Independent Review (Kimi 2.7). STOP HERE.**
