<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T123 · Phase 0 — Repository Understanding

## 1 · The task, and the block it opens

`tasks.md:230`: "An arriving notification appears in the list. Verifies `notificationArrivesInList`. Cites R35." It
opens the notifications block:
- **124:** reconnecting;
- **125:** no duplicates on resume;
- **126:** a header, never a URL token;
- **127:** reopen after renewal.

T123 builds the list and the stream reader the others will test.

## 2 · What exists today

| Piece | State |
|---|---|
| Route | `notifications` is in `AUTHENTICATED_ROUTE_PATHS` (`routes.tsx:154`), with **no element** |
| Client | `@themistra/api-client` generates auth, oidc and payments (`libs/ts/api-client/package.json:9`). **There is no notifications client** |
| Transport | `.oxlintrc.json` bans `fetch`, `XMLHttpRequest`, `EventSource` and `WebSocket`. The EventSource and WebSocket bans' own message says the notification stream is "L6's single permitted exception … the task that builds it lifts this ban deliberately and says why" |
| Decision | **O7 resolved (a)** (`design.md:85-95`, R59): a fetch-based stream reader carrying the in-memory access token in an `Authorization` header, never `EventSource`, never a URL token |
| Worker | `/notifications` is already in the API prefix set (`apiRequestPolicy.ts:36`), so it is network-only |

## 3 · The contract and the live service (MEASURED, 2026-12-21, through the edge on :5173)

| Fact | Measured |
|---|---|
| `GET /notifications/unread` | 200 `application/json`, **10** items for the T105 merchant, newest first. Categories `PAYMENT` and `SECURITY`. **`link` is null in all 10** |
| `GET /notifications/stream` without a bearer | **401** |
| `GET /notifications/stream` with a bearer | 200 `text/event-stream`, `Cache-Control: no-cache, no-store…`, chunked. Captured on an invoice creation: `event:notification` / `data:{…one InAppNotification…}`. **No `id:` line, no space after the colon** |
| **Headers wait for the first event** | with nothing to send, **no status line arrives at all**. curl saw nothing for 33 s, then the headers came with the event. A fetch reader's `fetch()` therefore does not resolve until the first notification |
| **An idle stream is held open** | 200 s with zero bytes, until curl gave up. The server has `new SseEmitter(NO_TIMEOUT)` (`InappStreamRegistry.java:40`) and **no heartbeat** |
| Edge | Caddy routes `/notifications/*` to notification:8082 with `flush_interval -1` (`Caddyfile:22-26`) |
| Triggers | sign-in raises nothing; `payments.invoice.created` does ("New invoice for 1 on ETHEREUM created.") |

**The title is the body, sometimes cut short:** "Receipt … issued for invoice 20afd72b…" ends in "…", where the body ends
"…aaa44d." In every other live item the title equals the body.

Captures are kept in `scratchpad/t123/`. The suite's fixtures are those bodies verbatim.
