<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T126 · Phase 6 — Test Implementation

`features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx` has **10 cases**.

A successful renewal is injected only by stubbing the `accessToken.renew` seam: the stub retains the new token and
resolves with it. The failing renewal is the real one. The 401 is measured, with `Www-Authenticate: Bearer`.

| AC | Cases | What |
|---|---|---|
| AC1 | 1 | a stream 401 and a list 401 together make **one** renewal (held, then landed). The list is re-sent and the stream reopened with the new token |
| AC2 | 4 | it reopens with no timer advanced, the old token first and the new one after, "Reconnecting…" while down and cleared by the 200; what was missed is caught up once (T125); a later drop restarts at 1 s; a later 401 renews again |
| AC3 | 1 | a failed renewal: `/app/sign-in`, and no open over 120 s |
| AC4 | 1 | a refused renewed token: no tight loop at 999 ms, one renewal per backoff step (opens 2 → 4 → 6, renewals 1 → 2 → 3) |
| AC5 | 2 | every open (first, post-renewal, post-backoff) is the bare relative path with a bearer header and neither token in the URL; leaving while a renewal is in flight reopens nothing |
| AC6 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 10/10 |
| Notifications folder | 88/88 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3892/3892** over 108 files |
