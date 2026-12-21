<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T129 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Nothing saved" passes because the save is never caught | AC3 catches it; rows 17-20 make each such case catch a file |
| A bad date is refused for its order, not its shape | the refusal's words are asserted; row 27 shows the wrong ones |
| The late answers never landed | rows 19 and 20 save the file |
| The 401 case passes on any failure | row 26 fails it alone, at the session-ended line |
| jsdom's fake save hides a real one that fails | the same `save()` ran in real Chrome (06 §3) |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 3 + 11 + 3 + 15 + 1 = **33** |
| Rows | **28/28** and the canary (mine, and Kimi's independent run) |
| Per-case | **33/33** |
| Whole suite | **3949/3949** |
