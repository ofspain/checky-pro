<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T76 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |

Kimi reproduced 14/14, 2729/2729 and 12/12 and found **no defect**. It now agrees the fiber walk was the right
instrument. Its four observations, checked:

| # | Kimi | Checked | Resolution |
|---|---|---|---|
| 4.1 | The walk depends on React internals | True, and owned: it throws by name on a missing link, and the driver's sentinel must find the key while it is shown | Accepted, no change |
| 4.2 | `structuredClone(location)` could throw on a future non-serialisable field; copy five fields instead | A throw is a **red** case, never a silent pass. A five-field copy would **stop comparing** any field a future router adds, including one that carries state | **Rejected, no change** |
| 4.3 | *"A module-scope holder that never rendered would survive both the state walk and the render assertions… a fundamental limit"* | **Half true.** T76's own suite cannot see it. But the tree can: **TR-T76-14** (Phase 10, stashed and never displayed) is **KILLED** by T35's AC7 in `signOutClearsMemoryAndEndsSasSession` (*"finds mutable state only where sign-out clears it or this list excuses it"*). TR-T76-10's record run already listed that suite as a killer | **Corrected**: the guard exists, and it is outside T76 |
| 4.4 | The walk collects every string; strength rests on fixture uniqueness | True; `ZQXJ` occurs nowhere else, and the sentinel proves the walk can match it | Accepted, no change |

**No suite change.**
