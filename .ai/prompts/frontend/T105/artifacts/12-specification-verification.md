<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T105 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. **The AC split (7/3/9/3) is right**, the first correct manifest in thirteen tasks,
and so are the counts and the row-8 account.

Two notes are wrong:
- **Minor 1:** "Phase 10 only hardened vacuity resistance". **Phase 10 changed nothing.** It audited, and the suite
  is byte-identical to aa4f0952.
- **Minor 3:** "the `tasks.md` record case … does not run through Vitest". **It does.** It is a Vitest case that reads
  `spec/frontend/tasks.md` (AC4). What was done by hand is its **mutation**: `tasks.md` is outside `REVERT_PATHS`.
  The edit failed the case, and the file was restored.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:202`: the six states in that order; `paymentForwardPathRendersInOrder` | an `<ol>` of the six names in `agents.md:73` order, for every forward state (AC1, rows 2-3); the named suite exists, 22/22; the record is asserted | **met** |
| **R32** the current state shown truthfully | a status line from the server's `state`; the current step only, marked by `aria-current="step"` and weight (rows 5-7); the reader fails on any state not in the contract (rows 12, 14, 15) | **met** |
| **L8** shown as they occur | no step but the current one is marked (option a, OQ-T105-1; row 4, the "everything before" variant, is killed). Measured: real payments skip WATCHING and CONFIRMING (00 §5) | **met** |
| **`agents.md:75`** FINALIZED "finalized, receipt pending"; HELD never "pending" | `finalizedStatus` "Finalized, receipt pending" (row 10); HELD "On hold" with no path (rows 9, 11) | **met** |
| **L6, L11, L14** | the existing generated-client read (one request, row 23); catalogue copy pinned (rows 21-22); no route | **met** |
| A11y | an ordered list, `aria-label` "Verification steps", `aria-current="step"`, and a non-colour visible mark | **met** |

## 3 · Verdict

**PASS.**

Carried:
- **Owner:**
  - OQ-T105-1, option (a), open to override;
  - OQ-T104-1;
  - OQ-T104-2;
  - OQ-T98-7.
- **Backend: FU-T105-1.** CONFIRMING is never entered; `confirmations` is frozen after SEEN and 0 after FINALIZED;
  `amount` is `"0"` before finality, against `payments.yaml`.
