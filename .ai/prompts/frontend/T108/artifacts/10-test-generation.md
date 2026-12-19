<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T108 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No step list" passes because the entry never rendered | the status cell must read "On hold", and the labels are exact. Row 2 (HELD gets the list) kills all ten cases |
| "No step name" passes over empty text | REACHED first: the text contains "On hold". Rows 2, 3 and 6 kill it |
| "No link" passes because no body carries a `receiptUuid` | the ATTESTED body does. Row 4 kills exactly that case |
| A built body differs from the live one only in the field under test | each is spread from the live body and changes only the predecessor's fields (D1). Rows 3, 5 and 6 split along those fields |

## 2 · Totals

- **Split:** AC1-AC2 5, AC3 5, AC4 1, 11 cases in all. No suite change.
- **Harness:** 7 rows; 6/6 own killed, 0 survivors, 0 broken.
- **Per-case:** 11/11.
- **Named suite:** 11/11.
- **Whole suite:** 3639/3639.
