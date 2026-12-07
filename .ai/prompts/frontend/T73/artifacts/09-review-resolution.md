<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T73 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md`; suite commit `4de888bc` |

## 1 · Verdict on Kimi's three observations

| # | Kimi | Checked against source | Resolution |
|---|---|---|---|
| 4.1 | AC1 does not click the account link; correct, because T70 owns it | T70 asserts the link's `href` at `recoveryCodesRequireAcknowledgement.test.tsx:509` | **Accepted, no change** |
| 4.2 | The cut depends on the all-caps convention; *"if a future developer exports a component in PascalCase … the case will catch it"* | True for PascalCase. **False for an all-caps re-export**: `export const ROLE_GATE = createBrowserRouter;` in `routes.tsx`, imported by the wizard, passed the Phase 7 suite **16 of 16** (measured, with the Phase 7 suite restored from `78596934` beside the mutant) | **A real hole. Fixed** (§2) |
| 4.3 | The extractor handles static relative imports only | No module on the path uses `import(` or `require(` today (grep) | **Pinned** rather than left as a note (§2) |

Kimi's verdict ("no defects") stands for the production code, which T73 does not change. It does not
stand for the instrument: its own observation 4.2 described the hole and then said the case covered it.

## 2 · Changes

1. **New AC2 case: "takes only plain strings from the route table".** For every name the path imports from
   `app/routes`, the route table must declare it as `export const NAME = '<string>'`, or as a
   `[…] as const` list whose items are string literals or `*_PATH` constants. The reader is probed first, in
   both directions: it accepts a string and a list of paths, and it rejects an all-caps re-export and a list
   holding a call. The existing all-caps case stays, because it names the offending file.
2. **The graph-probe case pins the extractor's blind spot.** No module on the path may contain `import(` or
   `require(`, and a probe shows the expression sees one.

## 3 · Harness rows added (tag `PH9`)

| Row | Mutant | Result |
|---|---|---|
| TR-T73-23 | `routes.tsx` re-exports `createBrowserRouter` as `ROLE_GATE`; the wizard imports it | **KILLED**, by the new case only. Passed the Phase 7 suite |
| TR-T73-24 | `HomeScreen` gains `void import('./ui')` | **KILLED**, by the graph probe |

## 4 · Gates

| | |
|---|---|
| Named suite | **17 / 17** |
| Whole suite (harness baseline) | **2676 / 2676**, 58 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| PH9 rows | **2 / 2 killed**, 0 disagreements |

Phase 10 re-runs all 24 rows against this suite and repeats the per-case audit.
