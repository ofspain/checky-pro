<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T125 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T125): a resumed notification stream catches up with no duplicates (R35)
```

## Commit message

```
The stream has no replay, so a resume re-reads GET /notifications/unread.
Each read remembers the ids that arrive after it was issued, and puts its
new items just below them: at mount that is T123's order, and on resume
the missed items go on top, below what the reopened stream brought.
Membership is by notificationUuid alone, since the stream and unread copies
of one notification carry different createdAt strings (measured).
```

## Files

- **Production:** `features/notifications/NotificationsScreen.tsx`.
- **New suite:** `features/notifications/notificationsReconnectWithoutDuplicates.test.tsx`, 18 cases.
- **Pins:** none moved.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3882/3882** |
| Harness | 14/14 killed |
| Per-case | **18/18** |
