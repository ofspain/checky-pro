<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T81 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| `expectNoTrace`'s link and `href` checks run over an EMPTY set on home for refused visitors | **True, and recorded in the helper.** Its probe is AC1: the same `adminLinks` finds exactly one link for ADMIN and COMPLIANCE (TR-T81-1, -3, -20, -21 kill through it). The text check (`/admin/i` over the whole page) bites on its own: TR-T81-2, -5, -19 are killed through AC2 |
| "Never mounts" passing because the observer saw nothing | AC2 asserts the observer **recorded** the home heading first; TR-T81-17 (screen mounted, then redirected) is killed only by this case |
| AC3's malformed table unreadable for a reason other than the one named | Its CONTROL shows readable twins decode (TR-T81-6 kills it) |
| AC3's encoding fixture not exercising `-`, `_` or padding | It asserts all three of its own segment; TR-T81-8 kills it. Padding survives by design (TR-T81-10) |
| AC4 passing because the navigation never happened | It asserts the new pathname before the absence; TR-T81-13 is killed only by AC4 |
| Console spy too narrow | Spies every console function (>15), and caught React's act warning on first run (06 §4) |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 25: 1 canary, 22 regressions, 2 predicted survivors |
| Result | **22 / 22 killed** (21 own, 1 inherited), canary live, both survivors as predicted, 0 broken |
| Per-case | **14 / 15**; the other is the `tasks.md` record case |
| Named / whole | **15 / 15**; **2801 / 2801** |
| `tsc` / `oxlint` | 0 / 0 |

## 3 · Carried

D6 (stale between navigations); OQ-T78-2 now closed by `aebcbf46`, pending more whole-suite runs without a sighting.
