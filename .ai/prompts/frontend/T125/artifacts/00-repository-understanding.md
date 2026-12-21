<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T125 · Phase 0 — Repository Understanding

## 1 · The task

`tasks.md:232`: "Resuming the stream shows no duplicate items. Verifies `notificationsReconnectWithoutDuplicates`. Cites
R35." It is the second half of R35's drop clause: "…and SHALL resume without duplicates".

## 2 · The server has no replay (read)

`InappStreamController.java` (javadoc): the stream "sends only notifications pushed *after* the connection is
established - no `Last-Event-ID` backfill; `InappReadController`'s own unread endpoint is the sole backfill path". The
live events carry no `id:` field (T123 00 §3).

**So, after T124, a notification created while the stream was down is shown only if the screen re-reads
`GET /notifications/unread`.** Today nothing re-reads it.

## 3 · Measured (2026-12-21, local stack, the T105 merchant; captures in `scratchpad/t125/`)

| Step | Measured |
|---|---|
| Unread before | 12 |
| `notification` stopped; invoice created | **201**: payment-service accepts the create, and the event waits in Kafka |
| `notification` started | unread answered 200 about 13 s after the stop |
| Stream opened at once | **the missed notification arrived over the stream**, because notification-service consumed the backlog after the subscription |
| Unread after | **13**: the same notification is there too |
| **The two copies** | the **same `notificationUuid`** (`f7116b0a-…`). **`createdAt` differs: the stream has `…540363583Z` (nanoseconds), unread has `…540364Z` (microseconds, rounded)** |

**Consequences:**
- A missed notification reaches the screen by the stream, by the unread re-read, or by **both**. Which one depends on
  whether the reopen beats the backlog: today a backoff reopen at 1-30 s may or may not.
- **De-duplication must key on `notificationUuid`.** Two copies of one notification have different `createdAt` strings,
  so any key or sort on time would treat them as two.

## 4 · What exists

T123's merge already skips an arrival whose id is listed (T123 row 3). Its initial-load merge appends unread items
not yet listed, **below** the arrivals.

On a resume that is the wrong place. Every missed item is newer than everything already shown, except what arrived on
the reopened stream itself.
