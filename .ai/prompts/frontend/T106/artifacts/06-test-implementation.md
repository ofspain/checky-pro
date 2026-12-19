<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T106 · Phase 6 — Test Implementation

`features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx`: **13 cases**. Its helpers are T105's, with
`statusOf` replaced by `fieldsOf`/`labelsOf`/`movedBack`.

## 1 · Split

| AC | Cases | What |
|---|---|---|
| AC1 the move back, with when, in its current state | 4 | CONFIRMING → SEEN (**built**, labelled: unreachable live, FU-T105-1); SEEN → WATCHING (**live**). Each: fields exactly Status + Moved back; the `<time dateTime>` is `reorgedAt` as sent; the path marks the current step only. Plus reorged-then-ATTESTED, and reorged-then-HELD (the line, no path) |
| AC2 truthful | 3 | `reorgedAt` null, and absent: fields exactly Status, no `<time>`. The line names no earlier state: REACHED (the label is present), then no other step name and no "from" outside the path |
| AC3 the reader | 4 | a number, an object, or a boolean `reorgedAt` fails the whole read (beside a good payment); reorged and never-reorged side by side |
| AC4 copy and record | 2 | the frozen label; the `tasks.md` record |

## 2 · Verified

- Named: **13/13**.
- Whole suite: **3623/3623** over 90 files (3610 + 13).
- `tsc` 0, `oxlint` 0.
- T105's suite is unedited.
