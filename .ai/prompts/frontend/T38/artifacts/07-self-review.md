<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T38 · Phase 7 — Self Review

A browser gate: the vitest harness cannot run it. Hand checks were made in the main checkout, which the dev server serves,
each restored at once. `git status` was clean after each.

## 1 · Hand checks

| Planted in `endSession.ts` | First result | After the fix |
|---|---|---|
| The button goes straight to `/app/signed-out`, skipping `/connect/logout` | AC1 **failed, but on AC2's evidence**: it timed out awaiting the end-session request before reaching the login question. Serial mode then **skipped AC3 and AC4** | **AC1 fails on its own evidence:** "sign-in stopped at the hosted page rather than resuming", landing on `/app/home`. **AC4 fails:** a code is issued to the same browser. **AC3 passes**, as a CONTROL must |
| No `id_token_hint` | — | AC1 and AC4 fail: **SAS does not return the browser to `/app/signed-out` without the hint**, so the hint is load-bearing |

The fixes (fe73b40e):
- the end-session request is recorded, not awaited;
- AC1's login assertion comes before AC2's;
- serial mode is off, so one failure hides no other case.

## 2 · Found along the way

AC4's first failure message printed the authorization code it was answered with. It is now compared without its query.

## 3 · For the reviewer

- **AC2's own assertions** (`id_token_hint` equals this session's token; the return is `/app/signed-out`) were not seen to
  fail on their own: each planted break fails earlier in the flow.
- **The surviving `JSESSIONID`** holds no authority: AC4 asks the server directly and is sent to `/login`.
- **Out of scope, still true:** revoke-all and password reset do not end other devices' sessions (Q15, D-032, not built).
