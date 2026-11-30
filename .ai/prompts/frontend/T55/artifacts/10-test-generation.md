<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T55 · Phase 10 — Test Generation

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-harness.py`, `10-mutation-run.txt` |

## Result

**18 / 18 regressions killed**, canary killed, **0 survivors**, **0 broken**, **1 disagreement (TR86,
carried and explained)**. Baseline `2238 / 2238`; `tsc` and `oxlint` clean. The harness grew from eleven
rows to nineteen, and **every one of the suite's 24 cases now has a targeted row** — not one is held by
the canary alone.

One production file changed: none. One test case was rewritten, because a mutant proved it vacuous.

---

## 1 · TR96 survived, and that is how the success-focus case was found vacuous

TR96 takes focus **only on arrival**, so success stops moving it. **Nothing detected it.**

The case asserted focus was on the heading after a success — but arrival already puts it there, and
unmounting a form the visitor was never in leaves focus exactly where it was. The screen could lose its
success-focus behaviour entirely and the case would stay green.

**This is the same hole the failure-focus case had**, found in Phase 6 and fixed there. The difference is
why it was missed: that case **failed**, so I examined it. Its mirror **passed**, so I did not. A green
case is not evidence; only a mutant aimed at it is.

The case now moves focus into the field, asserts it took it, submits, asserts the success copy rendered,
and only then asserts focus is back on the heading. TR96 kills it.

## 2 · TR81 repaired, and AC4 is measured for the first time

The repaired row swaps the **import and** the call. It now kills **exactly one case** — `puts the tab's
token on the request as a bearer (AC4)` — inside this task's suite alone, with the build gate gone from
its file list. The isolation the plan claimed is now true rather than asserted.

## 3 · Repairing a broken mutant made coverage look WORSE, and that is the lesson

While TR81 threw a `ReferenceError` it killed eleven cases. Three of those had **no other targeted row**,
so the moment TR81 became precise they appeared as canary-only:

- `sends ONE POST to /accounts/me/password carrying both passwords` (AC3's body)
- `CONTROL: the same journey with a current password DOES send` (AC5's control)
- `renders the same generic failure for a dropped connection` (AC7's reject arm)

**A broken row does not merely measure nothing — it inflates the apparent coverage of every case it
touches, hiding which cases are unmeasured.** Fixing a bad instrument makes the picture look worse before
it is better, and a repair that does not re-audit coverage leaves fresh holes open. TR97–TR99 close these.

## 4 · The eight rows added across phases 9 and 10

| Row | Target | Kills |
|---|---|---|
| **TR92** | AC1's signed-in half — the heading renders the success copy | 2 |
| **TR93** | AC2's **distinctness** — both fields carry the same label, which a count of two cannot see | 2 |
| **TR94** | AC8's storage half — the current password is written to `sessionStorage` | 1 |
| **TR95** | AC10's arrival focus — focus taken only on success | 1 |
| **TR96** | AC10's success focus — focus taken only on arrival | 1 |
| **TR97** | AC3's body — the two passwords are sent in each other's places | **1** |
| **TR98** | AC5's control — the guard fires for every password | 6 |
| **TR99** | AC7's reject arm — a dropped connection leaves the screen submitting | **2** |

**TR97 kills exactly one** and **TR99 exactly two** (the reject arm, and the byte-identical comparison
that now sees one origin differ), which is what each claimed.

**TR98 kills six, by construction and not by imprecision.** The control's claim *is* the happy path, so
any mutant that stops the request kills everything downstream of it. Recorded as an intrinsic limit
rather than smoothed over — the same honesty T54 applied to TR76's unmeasurable `sent` half.

## 5 · TR86 still disagrees, and still should

Predicted a survivor, kills two. Phase 9 §5 explains why the prediction was wrong and why the conclusion
(the contract gap is real, `OQ-T53-5` stays open) is unaffected. The disagreement is left standing rather
than relabelled, because relabelling it would erase the record that a prediction was tested.

## 6 · Coverage, stated as a measurement

24 cases. 18 killed by the canary; **6 legitimate canary survivors** (two source scans, two pure boundary
cases, one pure control over the catalogue, and the gate case — a blanked screen still redirects).
**Zero cases killed only by the canary.** Every case has at least one targeted row.

**Phase 10 complete.** No production code changed.
