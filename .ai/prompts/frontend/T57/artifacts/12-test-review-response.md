<!-- MODEL: Claude Opus 5 — Phase 12 (Test Review Response). -->

# frontend · T57 · Phase 12 — Test Review Response

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/11-test-review.md` |
| **Produces** | `artifacts/12-test-review-response.md`, `artifacts/12-mutation-run.txt` |

Kimi's Phase 11 returned **eleven findings — ten Positive and one Observation** — and concluded *"No
further test changes are required for T57."* Its citations check out. Its one substantive sentence is
**wrong**, and chasing why found the widest hole in the suite.

---

## 1 · The coverage number was wrong, and the error was mine first

Phase 10 said *"16 of 17 cases hold a targeted kill."* **17 was the number of cases that appeared in a
kill list** — not the number of cases in the suite. Kimi restated it as *"16 of 17 **non-control** cases
have a targeted kill"* and then named the control as the exception, which cannot both be true.

The real figures, against the denominator `vitest` reports:

| | |
|---|---|
| Cases in the suite | **29** |
| Targeted kill | **16** |
| Canary-only | **1** |
| **Killed by no mutant at all** | **12** |

**A denominator taken from the kill list can only ever flatter the suite**, because a case nothing kills
cannot appear in it. This is T54's denominator error in a new costume, and the same consequence: it hid
cases nothing measured.

## 2 · Auditing the twelve found an unpinned list

Seven of the ten AC5 channel rows had no mutant of their own. On its own that is tolerable — they share
one `it.each` body, and TR104, TR105 and TR110 prove the mechanism fires. **What was not tolerable is
that the list itself was unpinned.**

Every AC5 row is a negative over whatever `FORBIDDEN` contains, **and the control that proves the needles
work iterates the same list** — so deleting an entry deletes its check *and* its control together.

**Measured, not reasoned.** Removing `['a socket', /\bWebSocket\b/]` by hand left the suite **green at 28
passed**. `sendBeacon` could have been dropped the same way, in the task whose entire subject is that
channel.

`AC5c` now pins the ten labels and the length. The count alone would not do — swapping one needle for
another preserves it — so the labels are pinned by name. This is **T42's failure mode on a list instead of
a spy**, and T173's lesson in its own words: pin what the instrument owns, not merely that it runs.

## 3 · TR118 took three attempts, and each failure was a known lesson

| Attempt | Outcome | |
|---|---|---|
| delete the entry | **BROKEN**, "2267 of 2268 ran" | the list feeds `it.each`, so removing an element removes a **test row** and the run is not comparable. **T42: a mutant on a list feeding `it.each` must RENAME, not delete.** |
| rename, bare anchor | **refused** — "matches an anchor 2 times" | AC5c's own comment *quotes* the entry it pins, so the text occurs twice. The uniqueness guard caught it; T173 is where that guard was earned. |
| rename, anchored on the trailing comma | **KILLED, exactly one case** | only the live list entry is followed by a comma |

**The guards did their jobs in order** — BROKEN detection, then anchor uniqueness — and neither failure
was scored as a kill. T36 and T173 had each credited a BROKEN mutant as KILLED before those guards
existed.

## 4 · The remaining unkilled cases, named rather than counted

Five are **unkillable by construction and that is correct**: four controls and the `OQ-T57-3` limit
recorder assert over **literals**. They are the instruments that prove the patterns, not claims about the
code, so no production mutant can reach them. Naming them is the difference between a case that is
honest-by-design and a case nothing measures.

`reads CODE, not prose` is held by **TR109's declared survival** rather than by a kill — a survivor that
was predicted is a measurement of the instrument's direction, which is the whole reason it is paired with
TR110.

## 5 · Kimi's findings

R1–R9 and R11 are accurate and need no action. **R7 is withdrawn**: it certifies the coverage claim as
honest, and §1 shows it was not. **R10** — that Phase 8 missed the scan-scope issue — is correct, and its
recommendation to carry the lesson forward is what §1 of this artifact does to Phase 11 in turn.

> Two consecutive reviews returned nothing actionable. The first missed a scan reading one directory while
> calling itself tree-wide; the second certified a coverage figure that was counting the wrong set. **Both
> were accurate about everything they examined.**

**Phase 12 complete.** No production code changed.
