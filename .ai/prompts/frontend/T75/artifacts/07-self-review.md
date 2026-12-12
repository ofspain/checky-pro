<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review + mutation). -->

# frontend · T75 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `06-implementation.md`, commits `459d01a0`, `77889726` |
| **Produces** | `07-self-review.md`, `07-mutation-harness.py` (39th copy), `07-mutation-run-pass1.txt`, `07-mutation-run.txt` |

## 1 · Harness result (pass 2, the record)

| | |
|---|---|
| Rows | **37**: 1 canary, 32 regressions, **4 EQUIV** (expected to survive) |
| Result | **32 / 32 killed**, canary killed, **4 / 4 EQUIV survived as predicted**, 0 broken |
| Per-case | **17 / 17** cases killed by a non-canary row |
| Baseline | 0 failed of 2715 |

## 2 · What pass 1 found (28/33, five survivors)

| Row | Why it survived | Resolution |
|---|---|---|
| **TR-T75-10** focus not moved to the heading after the 201 | **The suite's driver was vacuous for focus.** A bare `.click()` moves no focus, so the heading kept the focus it took on mount, and *"focus rests on the heading"* held whatever the screen did. It held for AC1 and for AC4's dismiss case | `click()` and `create()` now **focus, then click**, as a browser activation does. Row killed in pass 2 |
| **TR-T75-17** acknowledgement starts ticked | **Equivalent.** Create resets the box before the view can appear | Re-aimed to break both halves (killed); the single half is **TR-T75-35 EQUIV** |
| TR-T75-32/33/34 | Predicted: one half of a doubled reset | Survived, as the header says |

**And the per-case audit found two cases no row aimed at**: *"keeps T74's searches"* (killed by nothing) and
*"does not duplicate on re-render"* (killed only by TR-T75-2, which duplicates on every render). **TR-T75-36**
and **TR-T75-37** are aimed at them, and each is killed by its case alone.

## 3 · The EQUIV rows are a design fact, recorded

Every reset is done on **create** and on **dismiss** (frozen D3). Because the form is hidden on `'created'`,
no create can happen without a dismiss first. So either half alone is unobservable, which four survivors
measure. **TR-T75-33 matters beyond T75:** a dismiss that leaves the key in `createdKey` is invisible to every
case here, because `'idle'` hides it. **That is exactly T76's claim** (*"cannot be displayed again"*), and
T76 must find an instrument that sees retained state. A render-level suite cannot.

## 4 · Self-review against the frozen brief

| Check | |
|---|---|
| D1 `KeyText`: mono, break-all, no role or label | yes; TR-T75-3/-4/-5/-6 |
| D2 only the 201 parsed; non-empty string only | yes; TR-T75-26/-27 |
| D4 copy from state; absent = failed; generation ref | yes; TR-T75-11..-15 |
| D5 order and descriptions | yes; TR-T75-7/-8/-9 |
| D6 dismiss → empty form, heading focus | yes; TR-T75-19..-22. **The dismiss focus claim is real only since pass 2**, and no row targets it alone: the effect's `'idle'` arm also focuses on mount |
| D7 unreadable view with an ungated way back | yes; TR-T75-28 |
| D8 outcome inside the live region | yes; TR-T75-16 |
| D10 T74 lifted, not weakened | yes; TR-T75-36. T74's AC6 **gained** a driver probe |
| A second clipboard caller | argued in T69's case, as it demanded |

**No implementation finding.** One driver vacuity (focus), now fixed. A case count I wrote wrongly in
Phase 6 (18 for 17) is corrected there.
