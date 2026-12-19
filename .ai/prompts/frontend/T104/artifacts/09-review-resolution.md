<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T104 · Phase 9 — Review Resolution

Kimi's Phase 8 review (94a9c7e4) recommends accepting, with the owner noting the route placement. I checked
each claim against the source and the Phase 7 logs.

## 1 · Claims checked

| Kimi says | Measured | Verdict |
|---|---|---|
| Named 69/69, whole 3585/3585, `tsc` 0, `oxlint` 0 | the same at 81df6025 | **right** |
| "up by 89 tests from the T103 baseline of 3496" | T103 closed at **3513**; 3496 was T102. 3513 + 3 (new `it.each` rows over PRIMITIVES and FOCUSABLE, 05 §4) + 69 = 3585 | **wrong** |
| §4 manifest: AC1 8, AC2 10, AC3 12, AC4 16, AC5 8, AC6 15 | the verbose run gives **5 / 24 / 17 / 16 / 2 / 4**, and the AC names differ (06 §1). "Not reachable by others" is not tested by this suite: the MERCHANT guard is T98's `InvoicesRoute` | **invented** (eleventh task running) |
| §4 AC6: a key-leak case and a `tasks.md` record | **neither existed** | **wrong, but a real gap.** D11 says `tasks.md` records T104, and T103's suite carries both cases. **Added** as AC7 (§2) |
| §4 AC4: "201 navigates to detail (heading focused)" | the case asserts the detail heading's **text**, not focus. Focus on arrival is T100's | **overstated** |
| §7.1 row map, e.g. "TR-T104-5 wrong chain value", "12-19 toBaseUnits", "52-54 primitives not design-system" | row 5 is decimals 256; rows 12-19 are the reference, the refusals and the 400 mapping; toBaseUnits is 35-40 and 48-51; 52 is a stray `fetch`, 53 the missing boundary, 54 the form only on a failed list (`07-mutation-harness.py`) | **invented** |
| §5.6 "the not-created line … satisfying FU-T104-2" | FU-T104-2 is the **backend's** 503-for-a-bad-address; nothing in the SPA satisfies it. The line deliberately names no cause, per D6 | **wrong attribution** |
| §7.3 the independent run timed out; partial rows 1-29 agree | can't be checked (no log was committed). Kimi's commit touches only `08-independent-review.md`, and `frontend/src` here is byte-identical to 81df6025, so no live mutant came back with it | **consistent with the Phase 7 logs** |
| §3/§6 the only deviation is the route | 05 §2 records **four**: the D1 split into two primitives, D9 the route, D7/D8 following from it, and D3's `Number`. 06 §2 records the D2 example defect | **incomplete** |
| Verdict: accept | — | **agreed** |

## 2 · Changes

**AC7, 2 cases, test-only (24edea95):**
- **no key name leaks** with all six refusal lines and the not-created line on screen at once. The case first
  asserts it reached that state.
- **records T104 in `tasks.md`**, matching `tasks.md:199`'s wording.

**Measured alone, tests committed first:**
- **Row 55** (a refusal line shows its key name) kills 19 cases, the new key-leak case among them. It is added to
  the harness file.
- **The `tasks.md` record:** editing `Verifies` to a different suite name in `spec/frontend/tasks.md` kills the
  record case alone (1 failed of 71). The file was restored with `git checkout`. It sits outside `REVERT_PATHS`, so
  it is measured by hand, not by the harness ([[record-cases-are-measurable]]).

**Totals:**
- Named suite 71/71.
- Whole suite **3587/3587**, 88 files.
- Harness: 55 rows, 52/52 own killed, equivalents 20 and 24.
- Per-case coverage **68/71**. The 3 unreached cases are 07 §3's.

No production change.

## 3 · Owner items, unchanged

- **OQ-T104-1:** the chain picker, `ChoiceGroup` + `ChoiceOption`; open to override.
- **OQ-T104-2:** no `/app/invoices/new`, because L14 lists the route set verbatim; the form is on the list screen.
- **OQ-T98-7:** still open.
