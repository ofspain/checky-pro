<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T72 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/07-mutation-harness.md`, `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

## 1 · Disposition

| Finding | Severity | Resolution |
|---|---|---|
| §3.1–§3.6, §6 | Positive | Acknowledged; nothing to do. |
| **§4.1** — AC10 leaks a mount between two `regenerate()` calls | Hygiene (per Kimi) | **ACCEPTED AND FIXED — and it was a vacuous assertion, not just hygiene.** See §2. |
| §4.2 — `MfaEnrollmentScreen.tsx` nears a complexity threshold | Observation | Acknowledged; no refactor (Kimi recommends none; Phase 9 forbids one). Recorded as **`OQ-T72-1`**. One figure was off: the top comment is **95** lines, not "over 100". |
| §4.3 — no cancel path from the regenerate form | Observation | **Confirmed against source**: the catalogue has no cancel key, and the only `setStatus('offering')` is the begin-409 arm. Within R13. Recorded as **`OQ-T72-2`**, not built. |
| §5 — the Phase 7 flake | Observation | Agreed: unconfirmed, not blocking. Phase 9's harness baseline was a fourth clean whole-suite run (2659/2659). |

Every claim was checked against source before being accepted. Kimi's leak claim was correct. Its rationale
for the second mount ("to show focus moves from the form to the heading") was not: nothing in the first mount fed
the second.

## 2 · §4.1, and what the review missed

The tail of `wires both fields to the one failure line, and focuses the heading on success` was:

```ts
const { container } = await regenerate();
const second = await regenerate();
expect(document.activeElement).toBe(heading(second.container));
```

The leak is real: `mounted` is overwritten, and `afterEach` unmounts only the second root.

**The bigger problem was that the assertion was true before the click.** Opening the regenerate form
moves focus to the heading (the `'regenerating'` arm of the focus effect, `TR-T72-46`). jsdom moves focus
on neither `type()` nor `.click()`. So focus sat on the heading throughout, and the success arm
(`'regenerated'`) was never tested. This is the same shape as `TR-T72-46`, one status later.

**Measured before the fix.** I deleted `|| status === 'regenerated'` from the focus effect and ran the
named suite: **60 / 60 passed.** No row in Phase 7's 68 made this mutation, so the per-case audit couldn't
see it. The case had killed *other* rows (its failure-line arms), and that made it look measured.

### Fixed

1. **One mount.** The tail now arrives enrolled once, opens the form, types both credentials, and
   **puts focus on the submit control**. A real click leaves focus there, and the success view doesn't render that control. A guard asserts
   focus really moved. Another asserts the success line reached the live region, so the focus claim
   is about the success view (`outcome-reached-beats-non-trivial`).
2. **`TR-T72-69 PH9`** was added to the harness: the `'regenerated'` arm is removed from the focus effect.

| Row | Before fix | After fix |
|---|---|---|
| `TR-T72-69` | survived (60/60 named) | **KILLED/own**, by exactly `…focuses the heading on success` |

Harness run `PH9`: baseline 0 failed of 2659, 1/1 killed, canaries none survived, 0 broken, 0
disagreements. The test edit and the row were committed (`3e12dd5b`) before mutating.

## 3 · Open questions recorded

- **`OQ-T72-1`**: `MfaEnrollmentScreen.tsx` (843 lines) now carries begin, confirm, disable and
  regenerate. The next task that touches this route should split the management view (disable +
  regenerate) from enrollment, or extract the mode-driven credential form. It joins `OQ-T71-4` (the flat
  union), which said the same thing one mode earlier.
- **`OQ-T72-2`**: no way back from the regenerate form except completing it or navigating away. A
  cancel control would need a status transition to `'offering'` and a new catalogue key. That's a design
  decision, not a T72 defect.

## 4 · Gates after the fix

| | |
|---|---|
| Named suite | **60 / 60** |
| Whole suite | **2659 / 2659**, 57 files (harness baseline) |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Harness | **69 / 69 killed** (68 from Phase 7 + `TR-T72-69`), 2 canaries killed |

**Production code changed by this phase: none.** One case's tail was rewritten and one harness row was added.
