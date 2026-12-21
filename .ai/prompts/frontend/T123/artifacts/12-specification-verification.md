<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T123 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split is now right (AC3 17). On the minors:
- **Minor 1 is slightly off.** `settle()` waits six `setTimeout(0)` turns, which are **macrotasks**, not microtasks. They let
  the stream's `read()` and React's commits run between sends.
- **Minor 2 is wrong for the twelfth time.** The record case was mutated **by hand** and failed (07 §1).
- **Minor 3 is right.**

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R35**: an arriving in-app notification is shown in the list | the live event lands on top without a reload (rows 1-5); the unread list is read once through the generated client (rows 25-28) | **met** |
| **R59 / O7 (a)**: a fetch reader, the token in an `Authorization` header, never in a URL | rows 10, 11, 36; the only `fetch` in production is the reader's (row 23); `EventSource` and `WebSocket` stay banned (row 24) | **met** (T126 pins it further) |
| **L6**: every other call through the generated client | `createNotificationsClient` and its byte-identical regeneration; the call census | **met** |
| **L8**: the server's words and order | titles and bodies verbatim; no sort (rows 6, 7) | **met** |
| SSE as specified | 17 AC3 cases, rows 13-19 and 29-35 | **met** |
| **`notificationArrivesInList`** | the named suite passes 35/35, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**For T124 (measured in 00 §3):** the server holds an idle stream open with no heartbeat, and sends no headers until the
first event. So a drop shows up as a `read()` error or an end, never as a failed open. T124's reconnecting state should
be designed on those.

**Carried:**
- **Owner:** OQ-T123-1, OQ-T123-2, OQ-T122-1, OQ-T122-2, OQ-T121-1, OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1,
  OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
