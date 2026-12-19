<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T109 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split and the coverage table are right.

- **Minor 2 is wrong for the fifth time.** The record case runs in Vitest. Only its mutation was done by hand, and
  that mutation **failed** the case.
- **Minor 3 is true, and safe in direction.** Scanning `document.body` can only see *more* than the app. A leak from
  another test could make the case fail, never pass. A false pass would need the scan to see *less*. Each case also
  first asserts the screen rendered (REACHED).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:207`, `agents.md:76`: HELD never labelled pending; the case `heldNeverLabelledPending` | The live HELD invoice and payment say "On hold" twice and "pending" nowhere, in text or in any attribute (rows 2-5). Five surface cases pin the rest (00 §1). The named suite passes 4/4, and the record case is asserted | **met** |
| **R32** / **L8** | allowlist: only `paymentState.finalizedStatus` says "pending" (rows 2-4) | **met** |

## 3 · Verdict

**PASS.**

Carried, as before:
- **Owner:** OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2, OQ-T98-7.
- **Backend:** FU-T105-1.
