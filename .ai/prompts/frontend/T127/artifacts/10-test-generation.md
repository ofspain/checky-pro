<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T127 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC1's "no second renewal" passes because the stream never got its 401 | it asserts the second open first. Row 2 fails it with 2 renewals |
| AC2's "not reopened" passes because no renewal happened | it asserts the renewal, the new token held and the list landed first. Row 4 fails it with 2 opens |
| AC3's "reopens nothing" passes because the stream never joined | it asserts the 401 and the one renewal before leaving. Row 5 fails it with 3 opens |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 1 + 1 + 1 + 1 = **4** |
| Rows | **5/5** and the canary (Kimi, whole suite); all six again on the named suite |
| Per-case | **4/4** |
| Whole suite | **3896/3896** |
