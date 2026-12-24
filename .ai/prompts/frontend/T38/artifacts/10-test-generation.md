<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T38 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC2's three `expect`s are exact, but no planted break reaches them while sign-out still works (07 §3, Kimi 08 §6.2) | **unmeasured.** **Added:** AC2 is now `endSessionProblems(logouts, idToken)`, a pure check, and a CONTROL feeds it seven planted request sets. It reports no request, two requests, a missing hint, another session's hint, another return and another path; the good request passes |
| AC1's "no `/app/callback` on the way" passes if nothing navigated | it cannot: the `waitForURL` before it requires `/login` or `/app/home`, and the path is then asserted |
| AC3 passes vacuously | it asserts `GET /app/callback` was seen, as well as no `/login` |
| AC4's CONTROL uses another cookie jar | `page.request` shares the page's context, and the CONTROL is answered with a code, which only a held session gives |

## 2 · Totals

`pnpm e2e signOutThen` **5/5**; whole `pnpm e2e` **20** (19 at Phase 9 plus this CONTROL).
