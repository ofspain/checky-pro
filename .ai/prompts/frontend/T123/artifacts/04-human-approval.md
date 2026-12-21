<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T123 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): lock OQ-T123-1 (a) and OQ-T123-2 (a); clarify 2.3-2.6 |
| **Owner items** | **OQ-T123-1 and OQ-T123-2, frozen as (a)** (the owner's reply carried no override; open to it) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | the stream only while the screen is mounted | **Accepted** (D4) |
| 2.2 | the body only when it differs | **Accepted, amended:** the comparison is exact (`body !== title`), **not `.trim()`**. Trimming would be the screen deciding that two different strings are the same, and L8 is the server's words |
| 2.3 | the client mirrors payments | **Accepted, amended:** `createNotificationsClient()` takes **no arguments**, like `createAuthClient`, `createOidcClient` and `createPaymentsClient` (`libs/ts/api-client/src/index.ts:14-36`). The base URL is `''` inside, per L9/L10 |
| 2.4 | one file uses `fetch` | **Accepted** (D3). **Measured collision:** T57's `lintRejectsHandWrittenBackendFetch` pins the config "with no overrides (AC5)" (`:96, :115`). That pin is **changed deliberately, not loosened**: it now pins exactly one override, for exactly `src/features/notifications/notificationStream.ts`, which re-bans `XMLHttpRequest`, `EventSource` and `WebSocket` and lifts only `fetch` |
| 2.5 | the SSE parser | **Accepted** (D2), plus one case Kimi omits: **a CR at a chunk's end followed by an LF in the next is one line end, not two** (WHATWG SSE). The parser holds a trailing CR |
| 2.6 | the token | **Accepted, the name corrected:** `accessToken.current()` exists (`auth/accessToken.ts:46-48`). It is read once per open. With no token, nothing is opened |
| 2.7 | prepend; de-duplicate | **Accepted, amended:** the id is **`notificationUuid`** (the contract), not "`notificationId` (or `id`)". **No client-side sort:** the server's order stands (L8; `notifications.yaml:40` "newest first"). An arrival goes on top |
| 2.8 | empty, failed, 401 | **Accepted** (D5) |
| 2.9 | abort on leave | **Accepted** (D4) |
| 2.10 | ended or errored: left closed | **Accepted** (D4) |
| 2.11 | census pins | **Accepted**: measured by the whole-suite run, recorded in 05 |
| 2.12 | REACHED; text nodes apart | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **Client:** `createNotificationsClient()` (generated from `contracts/api/notifications.yaml`) and `createNotificationsApi(boundary)` behind the session boundary, as payments |
| D2 | **Reader** (`notificationStream.ts`): `fetch('/notifications/stream', { headers: { Authorization: 'Bearer ' + accessToken.current(), Accept: 'text/event-stream' }, signal })`. Read with `getReader()` and a streaming `TextDecoder`. SSE fields with or without the space. `\r\n`, `\n` or `\r` line ends, a held trailing CR, `:` comments ignored. Dispatch on a blank line, only for `event` = `notification`. `data` is parsed as JSON and kept only if it is a valid `InAppNotification` (5 required strings, `link` a string or null). A non-200 or a body-less response opens nothing |
| D3 | **Lint:** one `overrides` entry for that file alone. Its `no-restricted-globals` lists the other three transports; `no-restricted-properties` is unchanged there. The reason is in the ban message |
| D4 | **Lifetime (OQ-T123-1 a):** opened when `NotificationsScreen` mounts and aborted when it unmounts. No state is set after the abort. An end or error leaves it closed: no retry (T124) |
| D5 | **Screen:** `GET /notifications/unread` once. `StatusRegion`: loading, then the empty line for `[]` or the failure line for a non-200 (nothing on a 401). An `EntryList` of items in the server's order. Arrivals go on top, skipped if their `notificationUuid` is already listed. An unread read landing after an arrival merges, with no duplicate. Each item: the title (`Text`), the body only if `body !== title` (OQ-T123-2 a), and `createdAt` (`Timestamp`). No link |
| D6 | **Route:** `NOTIFICATIONS_PATH = 'notifications'` replaces the literal in `AUTHENTICATED_ROUTE_PATHS`, and its element is `NotificationsScreen`. Every signed-in role may open it |
