<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T125 · Phase 1 — Specification Extraction

## Business Rules
- **R35**: resume without duplicates.
- **L8**: the server's words and order. T123 froze **no client sort**.

## Locked Decisions
- T123 D5: arrivals go on top, and unread is merged by `notificationUuid`.
- T124 D3: a resume is an `onOpen` after a drop.
- T124 OQ-T124-2 (a): clear on the reopened 200.

## Acceptance Criteria (proposed)
1. **A resume re-reads the unread list.** On `onOpen` *after a drop*, and not on the first open, the screen reads
   `GET /notifications/unread` once, through the generated client.
2. **No duplicates**, by `notificationUuid` only, whichever way an item came: stream then re-read, re-read then
   stream, or both with different `createdAt` strings (00 §3, measured).
3. **Missed items take their place** per OQ-T125-1.
4. **Shown items stay.** An item no longer unread (read elsewhere) is not removed. Removing is not R35's.
5. **A failed re-read** per OQ-T125-2.
6. **A re-read that lands after leaving** does nothing.
7. The record.

## Open Questions
- **OQ-T125-1 (owner): where missed items go.**
  - **(a)** Above everything shown before the drop, in the server's order, but **below anything that arrived on the
    reopened stream** before the re-read landed. That keeps newest on top without a client sort.
  - **(b)** Below everything, as the initial load does.
  - **(c)** Re-sort the whole list by `createdAt`. T123 froze no sort, and the two paths' `createdAt` strings differ in
    precision (measured).

  **(a) is proposed.**
- **OQ-T125-2 (owner): a failed re-read.**
  - **(a)** Show the existing line, "Your notifications could not be loaded.", and keep the list.
  - **(b)** Say nothing.

  **(a) is proposed:** missed items would otherwise vanish silently.
