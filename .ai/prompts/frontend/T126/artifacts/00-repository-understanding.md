<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T126 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:233`: "The stream authenticates per the chosen option and never places a token in a URL. Verifies
`streamNeverPlacesTokenInUrlAndReopensAfterRenewal`. Cites R59, L6. Blocked on Q3 and O7."

**Both blockers are resolved:**
- Q3 (`design.md:88`, 2026-10-08): the transport is SSE;
- O7 (`requirements.md:209`): a fetch reader with an `Authorization` header.

R59 asks for three things: an `Authorization` header, never a token in a URL, and **a reopen after a successful
renewal**. The suite name carries the last; T127 ("reopens after renewal", L18) carries it too.

## 2 · What is already met

| R59 clause | Evidence |
|---|---|
| `Authorization` header | T123 AC4 (rows 10-12); T124 row 21 (read anew on every reopen) |
| never in a URL | T123 AC4 (no token, no `?` or `#`); T123 AC6 (`fetch` in one file, no `EventSource`/`WebSocket`); T57's one-override lint pin |

## 3 · What is not: a stream 401 bypasses renewal

**T124 D3:** a stream 401 → `stopped`, showing "Live updates have stopped.". The stream is read with raw `fetch`
(L6's one exception), so it never passes the session boundary's middleware. **No renewal is attempted**, and the
screen keeps showing a list behind a dead token.

**Every other 401** on a protected call goes through `SessionBoundary` (`api/sessionBoundary.ts`):
- the request waits on the tab's single shared `renew()`;
- on success it is re-sent with the new token;
- on failure `onRenewalFailed` runs, which is clean re-auth (`auth/cleanReauth.ts`, R22 "no half session").

**`renew()` exists on the boundary** (`SessionBoundary.renew`: "joins the renewal in flight, or starts exactly one").
The stream can use it.

## 4 · Renewal cannot succeed today (read)

`auth/accessToken.ts:39-46`: `renew()` is a SEAM. Silent re-authentication "is the model the owner chose, and NO TASK
IN `tasks.md` BUILDS IT". It **always rejects**. So in production:
- a "successful renewal" never happens, and R59's reopen clause is **reachable only through the seam**;
- **but routing the stream's 401 into the boundary changes today's behaviour.** A rejected renewal runs clean
  re-auth, as for every other 401, instead of leaving the tab half-signed-in behind "Live updates have stopped.".

The cross-tab renewal (`crossTabRenewal.ts`, L18) and the 401 boundary were built and tested against this same seam.

## 5 · Measured (local stack, 2026-12-21)

A stream opened with an invalid bearer answers:
```
401 Unauthorized
Www-Authenticate: Bearer
Content-Type: application/problem+json
{"type":"about:blank","title":"Unauthorized","status":401,"detail":"A valid access token is required."}
```
That is the resource server's own 401, the same shape every protected call's renewal reacts to. The challenge
header is present, so `isFinal401` would never treat it as final.
