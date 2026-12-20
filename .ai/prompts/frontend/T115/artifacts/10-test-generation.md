<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T115 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Unknown, never Attested" passes on a blank screen | each case asserts the region line exactly and the receipt unchanged. Rows 4, 5 and 12 kill them |
| "No payments read" passes over an empty request log | each first asserts the receipt's own outcome line (REACHED). Rows 14 and 15 kill them |
| "Its own payment" passes because the invoice has one payment | two payments, the other ATTESTED and listed first. Row 6 kills it |
| "No reason" passes because the hold never rendered | the region must read "On hold" first. Row 10 kills it |
| "Receipt unchanged" checks only labels | six signed values are compared verbatim, as well as all sixteen labels |

## 2 · Totals

| | |
|---|---|
| Split | AC1 4, AC2 8, AC3 3, AC4 1, AC5 1 = **17**; no suite change |
| Rows | 15, of which **14/14 own** were killed |
| Per-case | **17/17** |
| Whole suite | **3734/3734** |
