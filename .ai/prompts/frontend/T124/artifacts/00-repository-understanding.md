<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T124 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:231`: "A dropped stream shows a reconnecting state. Verifies `streamDropShowsReconnectingState`. Cites R35."
R35: "IF the connection drops, THEN the SPA SHALL show a reconnecting state and SHALL resume without duplicates." The
second clause is **T125**.

## 2 · Where it lands

T123's reader **leaves a dropped stream closed** (D4): `openNotificationStream` returns on any non-200, on an end, or on
an error, and the screen never learns which. T124 makes the screen learn it, show it, and reopen.

## 3 · What a drop looks like (MEASURED, 2026-12-21, through the edge on :5173, by restarting `notification`)

| Case | Measured |
|---|---|
| **Drop after an event** (headers sent) | curl: **exit 18**, "transfer closed with outstanding read data", about 11 s after the restart began. In `fetch`, that is **`reader.read()` rejecting** |
| **Drop before any event** (no headers sent yet) | **Caddy answers 502** to the open request, because upstream sent nothing. So `fetch` *resolves* with **502**; it does not reject |
| **Reopen while the service is down** | **502**, six tries over 12 s |
| **Reopen once it is back** | 200, but **headers only with the first event** (T123 00 §3). A quiet account's reopened stream says nothing at all |
| **An expired token** | the stream answers **401** (T123: no bearer gives 401). Renewing the stream is **T127** |

## 4 · The consequence that shapes the design

**"Reconnected" cannot be observed on a quiet stream.** The server flushes no headers until it has an event to send
(`InappStreamRegistry.java:40`, `new SseEmitter(NO_TIMEOUT)`, no initial write). A reopened stream that is healthy and
one that is still pending look the same until a notification arrives.

**FU-T124-1 (backend):** notification-service should write something on open, such as an SSE comment (`:ok`). The edge
would then pass the headers through at once, and a client could tell "connected" from "pending". Recorded, and left
alone per standing practice.
