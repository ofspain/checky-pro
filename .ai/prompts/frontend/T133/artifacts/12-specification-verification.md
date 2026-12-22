<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T133 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. One statement is wrong: **"12 rows: 1 canary, 11 regular"**. There are **13**: the
canary and 12 regular, as its own "12/12" implies.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R37**: a zero-decimal token "shows a whole amount" (`tasks.md:243`) | list, detail and receipt show `1200`, `1000`, `200` whole (rows 5, 6, 12) | **met** |
| **R37**, the typed side; T104 D2 "refused, not truncated" | `5.`, `5.0`, `5.00`, `5.5` at 0, `2.50` and `.5` at 1 are refused and nothing is sent (rows 2-4, 9, 10) | **met**, as OQ-T133-1 (a) froze |
| **`zeroDecimalTokenShowsWholeAmount`** | 22/22, and the record is asserted | **met** |

**Not checked live** in this task's own run; the stack was down when it was built.

## 3 · Verdict

**PASS.** **Carried:** OQ-T133-1 (frozen a).
