<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T110 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No request when hidden or after unmount" passes because the interval never ran | each case first shows the interval running: 2 reads, then 3 after resuming; 2 before unmount. The canary kills all 11 |
| "A failed refresh keeps the view" passes because nothing ever refreshes | the same script's last step applies, ATTESTED and Paid. Rows 3-5 kill it |
| "Stale dropped" passes because the slow answer never resolves | it is released explicitly, after the newer one applied. Row 2 kills it |
| "Same line" passes when no line exists | the line is asserted as the announcement first. Row 12 kills it |
| "Focus kept" passes when the heading is refocused onto itself | focus is first moved to another element. Row 14 kills it |
| "No reload" passes vacuously | the same `<h1>` node holds across both refreshes |
| A fake-timer leak passes later suites | only `setInterval`/`clearInterval` are faked, restored in `afterEach`. 3654/3654 across all 94 files |

## 2 · Totals

| | |
|---|---|
| Split | AC1 3, AC2 2, AC3 2, AC4 3, AC5 1 = **11**; no suite change |
| Rows | 15, of which **14/14 own** were killed |
| Per-case | **11/11** |
| Whole suite | **3654/3654** |
