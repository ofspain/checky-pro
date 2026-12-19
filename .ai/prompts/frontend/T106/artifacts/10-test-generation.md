<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T106 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No moved-back line" passes because nothing rendered | the null and absent cases require the entry's labels to equal exactly `["Status"]`, so the entry rendered. Row 14 kills them |
| "Names no earlier state" passes over an empty line | it first asserts the moved-back label is present (REACHED). Row 2 kills it |
| The time case passes on any `<time>` | it asserts `dateTime` equals `reorgedAt` as sent. Row 9 kills it |
| A failed read passes because the list never renders | each bad body sits beside a good payment that renders without it (AC3 side-by-side). Rows 6 and 7 kill the reader cases |
| The "any state" claim is only shown for SEEN | WATCHING, ATTESTED and HELD each assert the line. Rows 3 and 4 kill them |
| The fields could be the status label twice | the labels are asserted in order and by value. Row 10 kills it |

## 2 · Split, measured

**AC1 4, AC2 3, AC3 4, AC4 2 = 13.** No suite change.

## 3 · Totals

| | |
|---|---|
| Rows | 14: 1 canary, 13 killable |
| Result | **13/13 killed own**; 0 survivors; 0 broken |
| Per-case | **13/13** (the `tasks.md` record measured by hand) |
| Named / whole | **13/13**; **3623/3623** |
