<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T126 · Phase 5 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `NotificationsScreen.tsx` | **D1:** any non-aborted end sets `dropped` and `reconnecting`. An `unauthorized` end that is not straight after a renewal calls `tabSessionBoundary(navigate).renew()`. On resolve, while mounted, it sets `afterRenewal` and calls `connect()` at once; on reject it does nothing, because the boundary's clean re-auth runs. Otherwise it clears `afterRenewal` and backs off. **D2:** `onOpen` clears `afterRenewal`. **D3:** the `stopped` state and its line are removed |
| `catalogue.ts` | `notifications.stopped` removed |

`auth/accessToken.ts` and `api/sessionBoundary.ts` are untouched. **The seam stays a seam.**

## 2 · Pins, MEASURED (3 failures, all expected), changed deliberately

| Pin | Change |
|---|---|
| T124 AC5 (`streamDropShowsReconnectingState`) | **Re-pinned per OQ-T126-1 (a).** The two "401 stops" cases became one two-row `it.each`: "a 401 on the first open / a reopen renews once, signs out cleanly, and opens nothing more". Each row uses the **measured** 401 and asserts: one `accessToken.renew` (the real, rejecting one); `/app/sign-in`; the token cleared; and no open over 120 s. The case count is unchanged at 25 |
| `screensRenderThroughDesignSystemPrimitivesOnly` key pin | − `notifications.stopped` |
| `lintRejectsHandWrittenBackendFetch` AC2 end-to-end build | failed only on the interim `tsc` error from T124's `N.stopped`, and passed once T124 was re-pinned |

**Measured on the way:** the memory router's `location.pathname` **includes the basename** (`/app/sign-in`), so the
re-pinned cases assert that, not `/sign-in`.
