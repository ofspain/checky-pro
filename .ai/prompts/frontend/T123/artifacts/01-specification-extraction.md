<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T123 · Phase 1 — Specification Extraction

## Business Rules
- **R35:** an arriving in-app notification is shown in the list. Dropping and resuming are T124 and T125.
- **R59 / O7 (a):** a fetch-based reader, the access token in an `Authorization` header, never in a URL (pinned by
  T126; built here).
- **L6:** every other backend call goes through the generated client, so `GET /notifications/unread` needs a generated
  notifications client.

## Locked Decisions
- **L6 / O7:** the stream is the one named transport exception. The lint ban is lifted for one file, by name, with the
  reason.
- **L8:** the server's words, verbatim.
- **agents.md:64:** the boundary owns renewal. T127 decides the stream's renewal; T123 adds no second renewal path.

## Files involved
| File | |
|---|---|
| `libs/ts/api-client/package.json`, `src/index.ts`, `src/generated/notifications.ts` | `createNotificationsClient` |
| `frontend/src/api/client.ts` | `createNotificationsApi` behind the boundary, mirroring payments |
| `frontend/src/features/notifications/notificationStream.ts` | **new**: the fetch reader and the SSE parser; the only file the lint exception covers |
| `frontend/src/features/notifications/NotificationsScreen.tsx` | **new** |
| `frontend/.oxlintrc.json` | the one-file override, with its reason |
| `frontend/src/app/routes.tsx` | `NOTIFICATIONS_PATH` and its element |
| `frontend/src/i18n/catalogue.ts` | a `notifications` group |
| the census pins | measured |

## Acceptance Criteria (proposed)
1. **The list on arrival:** `/app/notifications` reads `GET /notifications/unread` once, through the generated client,
   and lists each item newest first (title, body per OQ-T123-2, and time). An empty list says so. A failed read says so,
   and a 401 shows nothing (the boundary).
2. **An arriving notification appears in the list, at the top**, without a reload. It comes from the stream, through
   the reader, as the server's `event: notification`.
3. **The reader parses SSE as the spec does:**
   - `field:value`, with or without the space;
   - a blank line dispatches;
   - CRLF, LF or CR line ends;
   - an event split across chunks;
   - two events in one chunk.

   Only `notification` events are taken. A `data` that is not a valid `InAppNotification` is dropped, not shown.
4. **The stream is opened with `Authorization: Bearer <in-memory token>`**, `Accept: text/event-stream`, the relative
   path, and no token in the URL. T126 pins this fully; T123 asserts the header is sent.
5. **Leaving the screen closes the stream** (the request is aborted), and nothing is rendered after.
6. **The lint exception is exactly one file.** `fetch` is still banned everywhere else, and so are `EventSource` and
   `WebSocket` everywhere.
7. The record.

## Open Questions
- **OQ-T123-1 (owner): where the stream lives.**
  - **(a)** Only while `/app/notifications` is open: opened on arrival, aborted on leave.
  - **(b)** App-wide, in the authenticated layout, with a shared list, so a later badge or T110-style refresh could use
    it.

  **(a) is proposed:** the smallest surface for the one transport exception. (b) is a later task's choice, and T110
  already chose polling (OQ-T110-1 a).
- **OQ-T123-2 (owner): what an item shows.** The live title is the body, sometimes cut short with "…" (00 §3).
  - **(a)** The title, and the body only when it differs from the title.
  - **(b)** Both, always.

  **(a) is proposed.** In 9 of the 10 live items it avoids printing the same sentence twice, and the cut-short item
  still shows its full body. Neither option rewrites the server's words.

## Notes
- **`link` is null in every live item** (00 §3), so T123 renders no link. A non-null link is out of scope, and is
  recorded for a later task.
- **The "connected" moment is not observable** until the first event (00 §3: headers wait for the first event). T124
  must design its reconnecting state on stream *errors and ends*, not on a missing open.
