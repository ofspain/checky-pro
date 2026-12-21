<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T126 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T126): a notification stream 401 renews through the tab's boundary (R59, R22)
```

## Commit message

```
A stream 401 now asks the tab's session boundary to renew, sharing its one
renewal with every other 401. On success the stream reopens at once with
the new token, in the header, and catches up what it missed. On failure the
boundary signs the tab out cleanly. Today that is always, since renewal is
a seam that rejects. A renewed token the stream still refuses backs off on
the reconnect schedule, one renewal per step. "Live updates have stopped."
is gone, and with it the half session it left behind.
```

## Files

- **Production:**
  - `features/notifications/NotificationsScreen.tsx`;
  - `i18n/catalogue.ts` (`notifications.stopped` removed).
- **New suite:** `features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx`, 10 cases.
- **Pins:**
  - T124's two 401 cases, re-pinned deliberately;
  - the key pin, −1.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3892/3892** |
| Harness | 12/12 killed |
| Per-case | **10/10** |
