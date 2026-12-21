<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T127 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:234`: "The stream reopens after a successful renewal. Verifies `streamReopensAfterRenewal`. Cites R59, L18.
Blocked on Q3 and O7." Both blockers are resolved (T126 00 §1).

L18 (`design.md:63`): "Single-flight renewal and cross-tab coherence. At most one renewal runs per tab. Tabs share
renewal and sign-out…"

## 2 · What T126 already built and measured

| Claim | T126 evidence |
|---|---|
| a stream 401 renews, and the stream **reopens at once** after success with the new token | rows 3 and 4 (AC2) |
| **one renewal per tab**, shared with a list 401 (L18, in-tab half) | row 2 (AC1) |
| a later 401 renews again | row 7 |
| what was missed is caught up after the reopen | row 9 |

## 3 · What is left, read from the source

1. **A renewal won by another call.** When the stream's 401 joins a renewal **another call already started**, the
   stream reopens with that renewal's token. T126 AC1 starts both 401s together. **The order "another call first,
   the stream joins later" is not pinned.**
2. **An open stream needs no reopen on renewal.** Its token is checked only at open, and SSE holds no per-event
   auth. A renewal elsewhere while it is open changes nothing until it ends, and then T124 D1 reads the token anew.
   **This is by design, not a gap.**
3. **L18's cross-tab half is not wired.** `shareRenewalAcrossTabs` has **no production caller**
   (`api/crossTabRenewal.ts:121`, "Unreachable twice over today"), and `accessToken.renew()` always rejects. A
   sibling tab's renewal cannot reach this tab, so "reopen after a sibling's renewal" has no production path to
   pin. **Wiring it is R21's and task 33's** (that comment), not T127's.
