<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T123 · Phase 6 — Test Implementation

`features/notifications/notificationArrivesInList.test.tsx` has **35 cases**. The unread items and the stream event
are VERBATIM captures (00 §3). The stream is a `ReadableStream` that each case feeds by hand.

| AC | Cases | What |
|---|---|---|
| AC1 (D5) | 7 | the three live items in order, each showing its title, its body only when different, and its time; empty; four failures (500, not an array, a missing title, a numeric link); one read through the client with the bearer |
| AC2 (D5) | 4 | the live event lands on top without a reload; a second arrival above the first; an already-listed id is not repeated; an arrival before the list lands stays on top, and the list merges without a duplicate |
| AC3 (D2) | 17 | 11 parser cases: no space, one space, only one space taken, CRLF, bare CR, **CR and LF split across pieces = one line end**, a comment, no-data, a split event, two in one piece, nothing before the blank line. Plus, through the screen: an event split mid-data; a **multi-byte "…" split across chunks**; and four drops (another name, unnamed, not JSON, not a notification), each followed by a live event that still lands |
| AC4 (D2) | 4 | the stream path, `Authorization: Bearer`, `Accept`, no token or query in the URL; no token, no request; a 401 and a 503 deliver nothing |
| AC5 (D4) | 1 | navigating away aborts the signal, and a late event renders nothing |
| AC6 (D3) | 1 | across all production source, comments stripped: only `notificationStream.ts` calls `fetch(`, and no file names `EventSource` or `WebSocket` |
| AC7 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 35/35 (after the D2 fix in 05 §2) |
| `tsc` | 0 |
| `oxlint` | 0 |
| `libs/ts/api-client` typecheck | 0 |
| Whole suite | **3839/3839** over 105 files (3804 + 35) |
