<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T131 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC1 compares the scaler with itself | the shown forms are written out, and row 1 fails every one of them |
| A display at a fixed 6 still passes at 6 | it does; the other five decimals fail it (rows 2-6) |
| The detail's Paid and difference read another payment's decimals | the payment carries the invoice's decimals; a mismatch shows no discrepancy (T100) |
| AC4 found nothing because its pattern is wrong | the sentinel; and row 14, a correct shift of its own, fails it |
| The receipt case passes because the screen failed | the decimals field is asserted first |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 13 + 6 + 14 + 2 + 1 = **36** |
| Rows | **15/15** and the canary (mine, and Kimi's independent run) |
| Per-case | **35/36**; the scan's sentinel is a control |
| Whole suite | **4002/4002** |
