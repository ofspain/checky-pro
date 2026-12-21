<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T128 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **13/13 regular rows killed**, canary killed; no survivors, broken rows or disagreements |
| Kinds | 12 own, 1 inherited (row 11, T30's guard), as predicted |
| Per-case (`07-named-suite-audit.txt`) | **18/18** named cases and the new guard case fail on their own assertion under some row or the record edit. The guard's control case is not mutated |
| Whole suite, `tsc`, `oxlint` | 3916/3916, 0, 0 |

Rows 12-14 were added after the first audit: AC1's order and two AC4 cases had no row aimed at them.

**How it ran:** two git worktrees, rows split by `HARNESS_ROWS`, two workers each. The main checkout never held a mutant.

## 2 · For the reviewer

- **The guard was relaxed.** T30 F4 forbade `sub` outright; the owner allowed one exception (04 §4). Please check it is as
  narrow as D6-D7 say.
- **I missed that rule in Phases 0-4**, and so did Phase 3. A test run found it, not a reading.
- Rows 7, 10, 13 and 14 also fail the guard's literal check of the call. Each fails a behavioural case as well.
- **Not checked:** a live response (Docker is down), and the invoice detail and receipt views, which ignore the owner
  field and rest on the server's 404. They are outside this task.
