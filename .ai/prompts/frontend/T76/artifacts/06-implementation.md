<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T76 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `artifacts/05-implementation-plan.md` |

## 1 · What changed

| File | Change |
|---|---|
| `features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | **new**: 14 cases (counted with `it(` and `for … it(`: 1 instrument, 2 AC1, 5 AC2, 3 AC3, 1 AC4, 2 AC5) |

**No production file changed.** Every case passed against T75's screen, so D3 applies: there is no measured
path that redisplays the key. **No cross-cutting suite fired**: the whole run went from 2715 to 2729, exactly
this file's 14.

## 2 · What the work found

1. **The instrument works against a real React 19.3.1 tree**, and its own case proves it reads hook state: a
   typed name is found though the walk never visits props or DOM nodes.
2. **The sentinel is inside the driver**, so no case can reach a negative about state without the walk having
   first found the key while it was shown.
3. **The passing run proves nothing about whether the cases can fail.** Phase 7 must show that TR-T75-33's
   mutant and a second-holder mutant die.

## 3 · Gates

| | |
|---|---|
| Named suite | **14 / 14** |
| Whole suite | **2729 / 2729**, 61 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
