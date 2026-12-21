<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T124 · Phase 1 — Specification Extraction

## Business Rules
- **R35** (first half of the drop clause): a dropped connection shows a reconnecting state. Resuming without duplicates
  is **T125**.
- **R59**: the reopened stream still carries the token in a header (T123 D2, unchanged).

## Locked Decisions
- **T123 D4**: the stream lives only while `/app/notifications` is open, so reconnecting does too. Leaving cancels
  any pending retry.
- **agents.md:64**: the boundary owns renewal, so a 401 is **T127's**. T124 does not renew.

## Files involved
- `notificationStream.ts`: report *how* it ended.
- `NotificationsScreen.tsx`: the state and the retry.
- `catalogue.ts`.
- `streamDropShowsReconnectingState.test.tsx`.

## Acceptance Criteria (proposed)
1. **The reader reports its end.** `openNotificationStream` resolves to one of:
   - `aborted`: the screen left;
   - `unauthorized`: a 401;
   - `dropped`: any other non-200, a body-less response, a `read()` error, a `fetch` rejection, or a clean end.

   The measured 502 and the read rejection are both `dropped`.
2. **A drop shows "Reconnecting…"** in the `StatusRegion`, so it is announced. The list already shown stays.
3. **A drop is followed by a reopen**, on the OQ-T124-1 schedule, each reopen a fresh request with the token read anew
   (T123 D2). A reopen that drops again keeps the state and backs off.
4. **The state clears when the reopened stream answers 200** (OQ-T124-2). An arriving notification is the proof (00 §4).
5. **A 401 stops reconnecting** and shows "Live updates have stopped." T127 will replace this with a reopen after
   renewal. Retrying a 401 would only repeat it.
6. **Leaving the screen** during a backoff cancels the timer: no request after unmount.
7. The record.

## Open Questions
- **OQ-T124-1 (owner): the reopen schedule.**
  - **(a)** Back off 1 s, 2 s, 4 s, 8 s, 16 s, then every 30 s, with no limit while the screen is open. The schedule
    resets after a 200.
  - **(b)** A fixed 5 s.
  - **(c)** (a), but stopping after 10 tries with "Live updates have stopped."

  **(a) is proposed.** The measured outage lasted about 12 s, and a backoff rides it out without hammering a
  recovering service. Without a limit, a long outage still recovers on its own.
- **OQ-T124-2 (owner): when "Reconnecting…" clears.**
  - **(a)** When a reopened stream answers 200. On a quiet account that is the next notification, because of the
    backend's headers-on-first-event behaviour (00 §4; FU-T124-1 would make it immediate).
  - **(b)** When the reopen request is sent: optimistic, and false during an outage.

  **(a) is proposed:** it never claims a connection that has not been seen.

## Follow-ups
**FU-T124-1 (backend):** write an initial SSE comment on open (00 §4).
