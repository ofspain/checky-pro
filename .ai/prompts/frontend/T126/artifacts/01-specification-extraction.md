<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T126 · Phase 1 — Specification Extraction

## Business Rules
- **R59**: an `Authorization` header, never a URL token, and reopen after a successful renewal.
- **R21 / L18**: one renewal per tab, shared.
- **R22**: no half session. A failed renewal is clean re-auth.
- **L6**: the stream's `fetch` is the one exception (T123 D3).

## Locked Decisions
- T123 D1-D6;
- T124 D1-D5 (except D3's 401 branch, which this task replaces per OQ-T126-1);
- T125 D1-D4;
- agents.md:64: **the boundary owns renewal.** The stream asks it; it does not renew itself.

## Acceptance Criteria (proposed, OQ-T126-1 a)
1. **A stream 401 asks the tab's boundary to renew**, `tabSessionBoundary(navigate).renew()`. It joins one already in
   flight: one renewal per tab, however many 401s.
2. **Renewal succeeds → reopen at once** with the new token, read anew, in the header. The schedule resets, and the
   reconnecting line behaves as T124 (the reopened 200 clears it).
3. **Renewal fails → the boundary's clean re-auth runs**, as for every other 401. The screen sets nothing more after
   that.
4. **A second 401 right after a successful renewal does not loop.** The reopen's 401 runs the same path once more, and
   a renewal that keeps resolving to a token the server refuses is bounded by T124's schedule (OQ-T126-2).
5. **Never a token in a URL**, on every open, including the post-renewal reopen.
6. The record.

## Open Questions
- **OQ-T126-1 (owner): what a stream 401 does.**
  - **(a)** Ask the tab's boundary to renew. On success, reopen with the new token. On failure, the boundary's clean
    re-auth runs. **Today renewal always rejects, so a stream 401 now signs the tab out cleanly**, as every other
    401 does, instead of T124's "Live updates have stopped.".
  - **(b)** Keep T124's stop, and build no renewal hook until silent re-auth exists.
  - **(c)** Mark T126 and T127 not built until silent re-auth exists, as T117 and T118 were.

  **(a) is proposed.** It removes the one half-session path left in the SPA (R22). It fills R59 against the same seam
  the boundary and the cross-tab renewal were built on, and needs no change when silent re-auth lands.
- **OQ-T126-2 (owner): a renewal that "succeeds" but whose token the stream still refuses.**
  - **(a)** Treat the second 401 as a drop on T124's schedule: one renewal per backoff step, never a tight loop.
  - **(b)** Stop after one renewal and run clean re-auth.

  **(a) is proposed:** it reuses the schedule and cannot hammer the auth server.

## Consequence
The T124 suite's two 401 cases ("stops, never retries") change meaning under (a). Their renewal rejects, so clean
re-auth runs. They are **re-pinned deliberately**, and "Live updates have stopped." stays only if a later path needs
it.
