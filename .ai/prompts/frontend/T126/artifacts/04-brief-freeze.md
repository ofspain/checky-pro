<!-- MODEL: Claude Opus 5.5 — Phase 4 (Brief Freeze). -->

# frontend · T126 · Phase 4 — Brief Freeze

**The owner replied only "kimi done", so OQ-T126-1 and OQ-T126-2 are frozen as proposed (a).** Both stay open to
override. **This includes the visible change: today a stream 401 signs the tab out cleanly**, because renewal always
rejects.

## 1 · Kimi's findings, checked against the source

| # | Verdict | Note |
|---|---|---|
| 2.1 (a) | **accepted** | |
| 2.2 (a) | **accepted, simplified** | A 401 **straight after a renewal** is treated as a drop: no renewal then, and a reopen on T124's schedule. The next 401 renews again. So it is **at most one renewal per backoff step**, as Kimi asks, without a renewal inside the timer |
| 2.3 every `unauthorized` renews, no-token included | **accepted** | the no-token `unauthorized` (T124 D1) renews too, and a rejection signs out cleanly |
| 2.4 token read anew | **accepted**; already true (T124 row 21) | the post-renewal reopen is asserted too |
| 2.5 remove `stopped` | **accepted** | the `Live` member, its branch, `notifications.stopped`, and the key pin |
| 2.6 re-pin T124's 401 cases | **accepted** | Each asserts: one renewal; clean re-auth (`/sign-in`, the token cleared); and no further stream open |
| 2.7 **a fake `SessionBoundary` passed to `createNotificationsApi`** | **wrong** | The screen gets its boundary from `tabSessionBoundary(navigate)`, a module singleton over `accessToken` (`auth/tabSession.ts:35-42`). **There is nothing to pass one to.** The seam the boundary itself was tested against is `accessToken.renew`. The suite stubs it with `vi.spyOn(accessToken, 'renew')`: resolving after `retainAccessToken(RENEWED)` for success, and the real rejection otherwise. No production file changes for the test |
| 2.8 measured 401 | **accepted** | `Www-Authenticate: Bearer`, problem+json, body verbatim |
| 2.9 no two streams | **accepted** | the reopen is called only from the renewal's resolution |
| 2.10 | **accepted** | |

## 2 · Two consequences Kimi did not raise

- **A 401 leaves the stream down, so it is a drop for T125.** It sets `dropped`, and the reopened 200 re-reads the
  unread list. Missed items are not lost across a renewal.
- **While renewal is in flight, the line says "Reconnecting…"** (T124 D4). That is true: the stream is down.

## 3 · Frozen decisions

- **D1:** on any non-aborted end, set `dropped` and `reconnecting`. Then:
  - if the end is `unauthorized` and **not** straight after a renewal → `tabSessionBoundary(navigate).renew()`. On
    resolve, while still mounted → `afterRenewal = true` and `connect()` at once. On reject → nothing: the boundary
    has already scheduled clean re-auth;
  - otherwise (a drop, or a 401 straight after a renewal) → `afterRenewal = false`, and T124's backoff.
- **D2:** `onOpen` also clears `afterRenewal`.
- **D3:** `stopped` and `notifications.stopped` are removed.
- **AC1-AC6** as in 01.
