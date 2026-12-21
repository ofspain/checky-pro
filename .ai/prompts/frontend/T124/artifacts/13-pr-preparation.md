<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T124 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T124): a dropped notification stream shows "Reconnecting…" and reopens (R35)
```

## Commit message

```
The stream reader now resolves to aborted, unauthorized or dropped. The
notifications screen shows "Reconnecting…" on a drop and reopens one stream
at a time after 1, 2, 4, 8 and 16 s, then every 30 s. A reopened 200 clears
the line and starts the schedule over. A 401 stops with "Live updates have
stopped." Leaving the screen clears the timer and aborts the stream.
```

## Files

- **Production:**
  - `features/notifications/notificationStream.ts`;
  - `features/notifications/NotificationsScreen.tsx`;
  - `i18n/catalogue.ts`.
- **New suite:** `features/notifications/streamDropShowsReconnectingState.test.tsx`, 25 cases.
- **Pins grown, none loosened:**
  - the timer census, +1 row;
  - the key pin, +2;
  - T123's default stream now stays open, and its three end results are asserted.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3864/3864** |
| Harness | 24/24 killed |
| Per-case | **25/25** |
