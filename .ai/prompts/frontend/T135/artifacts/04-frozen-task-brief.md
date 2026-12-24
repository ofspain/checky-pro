<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T135 · Phase 4 — Frozen Brief

**Frozen as proposed on a bare "kimi done"** (open to owner override): **OQ-T135-1 (a)**, both vitest and Playwright;
**OQ-T135-2 (a)**, cite the keyboard, focus and live-region suites, with Tab order left as OQ-T174-5's gap.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1, 2.2 | **agreed**, frozen |
| 2.3 every route's first state in vitest; hosted `/login` in Playwright | **accepted**. The router needs `basename: '/app'`, which Kimi's sketch leaves out (measured in 00 §3's probe) |
| 2.4 the minimum data states | **accepted** as the list to reach. A state the screens cannot show is dropped and named, not invented |
| 2.5 contrast in the browser, zero violations **and zero incomplete** | **accepted** |
| 2.6 switch off the three jsdom-undecided rules, with a reason | **amended.** Only `color-contrast` is excused unmeasured: jsdom does no layout. For the other two the **cause is measured first**. If it is jsdom's, they are excused with that cause and checked in the browser. If it is the mount, it is fixed. "Cannot determine the cause" is not a reason. Any other undecided rule fails the suite |
| 2.7 sentinels in both | **accepted** |
| 2.8 cite the existing suites | **accepted, corrected.** `lintRejectsHandWrittenBackendFetch` (`src/api/`) is about `fetch`, not catalogue strings. The catalogue scan is in `screensRenderThroughDesignSystemPrimitivesOnly`. Each citation is checked to exist before it is written |
| 2.9 the record | **accepted** |
| 2.10 licence | **accepted**: MPL-2.0, a dev dependency, not bundled; the bundle is checked for it |

## 2 · Decisions

- **D1** `axe-core` (pinned) as a frontend dev dependency.
- **D2** `src/app/phase1ScreensPassAccessibilityChecks.test.tsx`: the real route table, `fetch` stubbed by path, every route
  in its first state and the 2.4 states. Zero violations, and only the excused rules may be undecided. Sentinels, the record.
- **D3** `e2e/phase1ScreensPassAccessibilityChecks.e2e.ts`: every first state and the hosted `/login` in the browser, all
  rules, zero violations and zero undecided, and a contrast sentinel.
