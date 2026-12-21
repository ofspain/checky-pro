<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T123 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T123 — Notification arrives in list (`tasks.md:230`; R35, R59, O7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding a fetch-based SSE transport exception for live notifications without letting it leak into the rest of the application

T123 introduces the only non-generated-client transport in the SPA (the stream), a new notifications client, a new screen, and a one-file lint exception. The challenge is keeping the exception narrow, parsing SSE correctly, and updating all the census pins that a new route/screen/client touches.

---

## 2 · Findings

### 2.1 · OQ-T123-1 must be locked to option (a): stream only while the notifications screen is open

**Issue:** Option (a) limits the fetch exception to the screen's lifetime. Option (b) would make the stream app-wide, introduce shared state, and require deciding what happens when navigating away.

**Severity:** High — scope/architecture decision.

**Evidence:**
- OQ-T123-1: options (a) and (b); (a) proposed.
- AC5: "Leaving the screen closes the stream (the request is aborted), and nothing is rendered after."
- Locked decision: L6/O7 says the stream is the one named transport exception.

**Recommended brief amendment:**
> Lock option (a). `NotificationsScreen` opens the stream in a `useEffect` on mount and aborts it in the cleanup function. No stream runs when the screen is not mounted. No app-wide notification context is created.

---

### 2.2 · OQ-T123-2 must be locked to option (a): show the body only when it differs from the title

**Issue:** The live data shows the title often equals the body, with one cut-short title. Option (a) avoids duplication; option (b) would print the same sentence twice.

**Severity:** Medium — UX decision.

**Evidence:**
- OQ-T123-2: options (a) and (b); (a) proposed.
- AC1: "lists each item newest first (title, body per OQ-T123-2, and time)."
- Note: "In 9 of the 10 live items it avoids printing the same sentence twice, and the cut-short item still shows its full body."

**Recommended brief amendment:**
> Lock option (a). Render `title` always. Render `body` only when `body.trim() !== title.trim()`. Do not truncate or rewrite either string.

---

### 2.3 · The generated client and API factory must mirror payments

**Issue:** L6 requires `/notifications/unread` to go through the generated client. A `createNotificationsApi` factory behind the session boundary should be added, analogous to `createPaymentsApi`.

**Severity:** High — mechanics.

**Evidence:**
- Files involved: `libs/ts/api-client/...` for `createNotificationsClient`; `frontend/src/api/client.ts` for `createNotificationsApi`.
- AC1: "reads `GET /notifications/unread` once, through the generated client."

**Recommended brief amendment:**
> Define:
> - `createNotificationsClient(baseUrl, options)` in `libs/ts/api-client`, generated from the notifications contract.
> - `createNotificationsApi(boundary)` in `frontend/src/api/client.ts` that applies the access token and boundary, matching `createPaymentsApi`.
> - `NotificationsScreen` uses `createNotificationsApi(tabSessionBoundary(navigate))` for the initial list.

---

### 2.4 · The stream reader must be the only file using raw `fetch`

**Issue:** The lint ban on hand-written backend fetches is lifted for exactly one file. The reason must be documented, and the override must be scoped to that file.

**Severity:** High — architecture/correctness.

**Evidence:**
- AC6: "The lint exception is exactly one file. `fetch` is still banned everywhere else, and so are `EventSource` and `WebSocket` everywhere."
- Files involved: `frontend/src/features/notifications/notificationStream.ts`; `frontend/.oxlintrc.json`.

**Recommended brief amendment:**
> Create `frontend/src/features/notifications/notificationStream.ts` containing `openNotificationStream(boundary)` that uses `fetch` with `Authorization: Bearer <token>`, `Accept: text/event-stream`, and a relative path. Add a one-file override in `.oxlintrc.json` naming this file and citing L6/O7 as the reason. No other file may use `fetch`, `EventSource`, or `WebSocket`.

---

### 2.5 · SSE parsing must handle real streaming edge cases

**Issue:** AC3 lists several SSE parsing requirements. A naive split on `\n\n` will fail for split multi-byte characters, CR line endings, or two events in one chunk.

**Severity:** High — correctness.

**Evidence:**
- AC3: "field:value, with or without the space; a blank line dispatches; CRLF, LF or CR line ends; an event split across chunks; two events in one chunk."
- Constraint: "The stream response is read with `getReader()` and decoded with `TextDecoder` in streaming mode, so a multi-byte character split across chunks survives."

**Recommended brief amendment:**
> Define the parser:
> - Use `response.body.getReader()` and `TextDecoder` in streaming mode.
> - Accumulate chunks in a buffer; decode incrementally.
> - Split lines on `\r\n`, `\n`, or `\r`.
> - Parse `field: value` or `field:value` (optional space after colon).
> - Dispatch an event on a blank line; ignore events whose name is not `notification`.
> - Parse `data` as JSON; if it does not match `InAppNotification`, drop it silently.

---

### 2.6 · The access token must not be cached, logged, or put in the URL

**Issue:** R59/O7 require the token in an `Authorization` header. The stream must read the token from the in-memory store at open time.

**Severity:** High — security.

**Evidence:**
- Constraint: "The token is read from the in-memory store at open, never cached by the reader, never logged, and never in a URL."
- AC4: "The stream is opened with `Authorization: Bearer <in-memory token>`, `Accept: text/event-stream`, the relative path, and no token in the URL."

**Recommended brief amendment:**
> At stream open, read `accessToken.current()` once and pass it to `fetch` in the `Authorization` header. Do not store it in module state, do not log it, and build the request URL from a relative path only.

---

### 2.7 · List state must prepend live events and de-duplicate by id

**Issue:** AC2 says an arriving notification appears at the top without reload. Within one stream, an id already listed should not be listed twice.

**Severity:** Medium — correctness.

**Evidence:**
- AC2: "An arriving notification appears in the list, at the top, without a reload."
- Brief "Scope / Out": "de-duplication across a resume (T125). Within one stream, an id already listed is not listed twice: that is AC2's list rule."

**Recommended brief amendment:**
> Store notifications in an array keyed/ordered by `createdAt` descending. When a parsed event arrives, prepend it only if no existing item has the same `notificationId` (or `id`). The initial list from `GET /notifications/unread` is sorted newest-first by the server; if not, sort in the screen.

---

### 2.8 · Empty, failed, and 401 states must be handled

**Issue:** AC1 describes empty list copy, failed read copy, and 401 shows nothing (boundary). The screen must distinguish these.

**Severity:** Medium — UX.

**Evidence:**
- AC1: "An empty list says so. A failed read says so, and a 401 shows nothing (the boundary)."

**Recommended brief amendment:**
> Add catalogue keys `notifications.empty`, `notifications.failed`. On 401, the boundary handles redirection; the screen renders nothing. On non-200/non-401, render `notifications.failed`. On 200 with empty array, render `notifications.empty`.

---

### 2.9 · Leaving the screen must abort the stream and stop rendering

**Issue:** AC5 requires cleanup. The `useEffect` cleanup must abort the fetch and close the reader.

**Severity:** Medium — correctness.

**Evidence:**
- AC5: "Leaving the screen closes the stream (the request is aborted), and nothing is rendered after."

**Recommended brief amendment:**
> Create an `AbortController` in the effect, pass its signal to `fetch`, and call `abort()` in the cleanup. After abort, ignore any further chunks and do not call `setState`.

---

### 2.10 · A stream that ends or errors is left closed

**Issue:** T124 will handle reconnection. T123 must not add retry logic.

**Severity:** Medium — scope guard.

**Evidence:**
- Constraint: "A stream that ends or errors is left closed in T123. T124 decides what follows. No retry loop is added now."

**Recommended brief amendment:**
> On reader error or stream close, simply stop reading. Do not schedule reconnects. The UI may continue showing the list already received.

---

### 2.11 · Census pins must be measured and updated

**Issue:** A new route, screen, client, catalogue group, and lint exception touch many existing census pins.

**Severity:** Low-Medium — mechanics.

**Evidence:**
- Brief "Files to Modify / Create": route sets, design render sites, key pin, generated-client census, `NOT_SESSION_STATE`, lint pin.

**Recommended brief amendment:**
> After implementation, run the whole suite and update:
> - `AUTHENTICATED_ROUTE_PATHS` and the route element in `routes.tsx`.
> - The design-system render census (new screen uses existing primitives).
> - The key pin (`notifications.*` keys).
> - The generated-client call census (`GET /notifications/unread`).
> - `NOT_SESSION_STATE` if the screen stores no session state.
> - The lint exception table to name `notificationStream.ts`.
> Record each change; none may be loosened.

---

### 2.12 · REACHED before every absence; text nodes joined apart

**Issue:** Standard vacuity guards from previous tasks apply.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "REACHED before every absence; text nodes joined apart in word scans."

**Recommended brief amendment:**
> For every test that asserts an item is not shown or a state is absent, first assert the expected positive state (list rendered, heading visible, etc.). Use the T120/T121 text-node join helper for any word scan.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T123-1 | Where the stream lives | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T123-2 | What an item shows | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T123 is the largest task in this set, introducing a new generated client, a new screen, a new route, and the only raw `fetch` in the application. The brief should lock both open questions to option (a), define the SSE parser behavior precisely, and list the census pins that will change. The biggest risks are an overly broad lint exception, incorrect SSE parsing, and token leakage.

**Recommended verdict:** do not freeze the brief until OQ-T123-1 and OQ-T123-2 are owner-resolved and findings 2.3–2.6 (client, lint exception, SSE parsing, token handling) are clarified. Findings 2.7–2.12 are lower priority but should be folded in if accepted.
