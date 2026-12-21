<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T124 · Phase 5 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `notificationStream.ts` | `StreamEnd`; `reconnectDelay` (D2); `openNotificationStream` takes an optional `onOpen` and resolves to a `StreamEnd` (D1). `onOpen` fires on a 200 with a body, before the first read |
| `NotificationsScreen.tsx` | a separate `live` state (D3). `connect()` opens a stream; on its end, `dropped` → "Reconnecting…" and one `setTimeout(connect, reconnectDelay(attempt++))`, `unauthorized` → stopped, `aborted` → nothing. `onOpen` → live and `attempt = 0`. Cleanup: `current = false`, `clearTimeout`, abort (D5). Two status lines (D4) |
| `catalogue.ts` | `notifications.reconnecting`: "Reconnecting…"; `notifications.stopped`: "Live updates have stopped." |

## 2 · Pins, MEASURED by the whole-suite run (9 failures, all expected), none loosened

| Pin | Change |
|---|---|
| `identityErrorsIndistinguishableAcrossAccountStates` AC6 (`PERMITTED_TIMERS`) | **+1 row**: `NotificationsScreen.tsx`, `settimeout` ×2 (the call and its type), with the reason. It failed twice without it: "no timer outside the permitted modules" and "exactly the timers that exist" |
| `screensRenderThroughDesignSystemPrimitivesOnly` key pin | + the 2 keys |
| T123 `notificationArrivesInList` | the 6 AC1 cases failed: their default stream was a JSON 200 that **ended at once**, so the screen now said "Reconnecting…". The default is now a stream that stays open (`quietStream`). The no-token, 401 and 503 cases also assert the `StreamEnd` (`unauthorized`, `unauthorized`, `dropped`) |

## 3 · A case dropped during writing

"With no token held, stops at once" cannot be reached through the screen: with no token, the route guard redirects
before the screen mounts. The no-token result is pinned on the reader (T123 AC4), and the screen's mapping of
`unauthorized` is pinned by the two 401 cases.
