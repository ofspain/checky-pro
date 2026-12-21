<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T123 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T123): in-app notifications, listed and streamed (R35, R59)
```

## Commit message

```
/app/notifications reads GET /notifications/unread through a new generated
notifications client, and opens the notification stream with a fetch-based
SSE reader: the in-memory token in an Authorization header, never a URL.
Each arrival goes on top, once. The reader is L6's one named exception,
and the lint config lifts fetch for that file alone.
```

## Files

- **`libs/ts/api-client`:**
  - `package.json` (generate);
  - `src/generated/notifications.ts` (new, generated);
  - `src/index.ts`.
- **`frontend/src`:**
  - `api/client.ts`;
  - `features/notifications/notificationStream.ts` (new);
  - `features/notifications/NotificationsScreen.tsx` (new);
  - `app/routes.tsx`;
  - `i18n/catalogue.ts`.
- `frontend/.oxlintrc.json`: one override.
- `features/notifications/notificationArrivesInList.test.tsx`: new, 35 cases.
- **Pins grown, none loosened** (05 §4). The client drift suite has +2 cases.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| `libs/ts/api-client` typecheck | 0 |
| Whole suite | **3839/3839** |
| Harness | 36/36 killed, three passes |
| Per-case | **35/35** |
