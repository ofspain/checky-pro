<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T131 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **15/15 regular rows killed**, all own; canary killed; no survivors, broken rows or disagreements |
| Per-case (`07-named-suite-audit.txt`, rows 1-14 and the record) | 33 of 36 failed. The other three were "one more", "no decimals" and the scan's sentinel |
| Rows 15 and 16, added for those two | row 15 fails "one more" (among 17), row 16 fails "no decimals" (among 3), on the named suite |
| **Per-case, final** | **35/36**; the sentinel is a control, failed by nothing |

## 2 · What the suite adds

00 §3's two holes are closed. **Row 3** (the detail Amount at a fixed 6) and **row 6** (the receipt Amount at a fixed 6) are
killed **only by this suite**, and so is **row 14**: a screen that shifts for itself, correctly, is caught only by AC4's scan.
The other twelve regular rows are caught by earlier suites too.

## 3 · For the reviewer

- AC4 is a text match, not a parse: it sees `{…}` between two tags. An amount passed as a prop to a component that renders it
  would escape it. None does today.
- Row 16 is T133's subject (a zero-decimal token). Here it only proves the "no decimals" case can fail.
- Rows 15 and 16 first ran beside each other: each baseline lost 129 and 178 cases and failed 4 and 5, so the harness scored
  nothing. Run alone, the baseline was 4002/4002.
- **Not checked:** the live endpoint.
