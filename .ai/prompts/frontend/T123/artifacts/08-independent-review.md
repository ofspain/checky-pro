<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T123 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T123 — Notification arrives in list (`tasks.md:230`; R35, R59, O7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `vitest run` (all invoice + notification suites) | **105 files, 3839 / 3839 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T123/artifacts/07-mutation-harness.py` | **36 / 36 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3839 / 3839**, up by 37 tests from the T122 baseline of 3802, matching the new T123 suite.

## 2 · What the implementation does

T123 adds a generated notifications client, a fetch-based SSE stream reader, and a screen that shows unread notifications and live arrivals.

### Production changes

- **`libs/ts/api-client`** — generated `createNotificationsClient`.
- **`frontend/src/api/client.ts`** — added `createNotificationsApi(boundary)` factory behind the session boundary, mirroring `createPaymentsApi`.
- **`frontend/src/features/notifications/notificationStream.ts`** — the one file permitted to use `fetch`. It:
  - Reads the in-memory token once per open and sends it in `Authorization: Bearer <token>`.
  - Requests `Accept: text/event-stream` at the relative path `/notifications/stream`.
  - Uses `response.body.getReader()` and a streaming `TextDecoder`.
  - Parses SSE line endings (CRLF, LF, CR), optional space after `:`, `event:` and `data:` fields, comments, split chunks, and multiple events per chunk.
  - Dispatches only `event:notification` events whose JSON parses to a valid `InAppNotification`.
  - Leaves non-200, no-body, ended, or errored streams closed (no retry).
- **`frontend/src/features/notifications/NotificationsScreen.tsx`** — new screen at `/app/notifications`:
  - Loads unread notifications once through the generated client.
  - Opens the stream on mount and aborts it on unmount.
  - Prepends each valid arrival to the top of the list, de-duplicating by `notificationUuid`.
  - Shows title always, body only when `body !== title`.
  - Shows loading, empty, and failed status lines via `StatusRegion`; 401 is handled by the boundary.
- **`frontend/src/app/routes.tsx`** — added `NOTIFICATIONS_PATH` and route element.
- **`frontend/src/i18n/catalogue.ts`** — added `notifications.*` keys (`heading`, `listLabel`, `loading`, `empty`, `failed`).
- **`frontend/.oxlintrc.json`** — added a one-file override for `features/notifications/notificationStream.ts`; `EventSource` and `WebSocket` remain banned everywhere.

### Test changes from earlier tasks

None. The new suite is `src/features/notifications/notificationArrivesInList.test.tsx`.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Initial unread list, empty, failures, generated-client bearer read | 7 | Strong. Exact titles, body-dedup, timestamp, failure copy, bearer pinned. |
| AC2 | Arrivals appear on top, no duplication, before/after unread list | 4 | Strong. Covers late unread, duplicate id, two arrivals, no reload. |
| AC3 | SSE parser spec compliance through unit and screen tests | 15 | Very strong. Covers all line endings, optional space, comments, blank lines, split chunks, UTF-8 splits, multi-event chunks, invalid events. |
| AC4 | Token in header, relative path, no token → no open, non-200 bodies ignored | 4 | Strong. Also asserts no token in URL. |
| AC5 | Stream aborted on leaving screen | 1 | Strong. Asserts signal aborted and late event renders nothing. |
| AC6 | Only `notificationStream.ts` calls `fetch`; no `EventSource`/`WebSocket` in production | 1 | Strong. Tree-walks all production `.ts/.tsx`. |
| AC7 | `tasks.md` record | 1 | Structural check. |

**Total: 35 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **36 / 36 regressions killed** (35 own, 1 inherited through the T57 lint pin).
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| AC1 list / empty / failure / order / client | TR-T123-6 to 8, 20 to 22, 25 to 28 | All killed |
| AC2 arrivals / prepend / dedup / cleanup | TR-T123-2 to 5, 9 | All killed |
| AC3 parser and through-screen parsing | TR-T123-13 to 19, 29 to 35 | All killed |
| AC4 token / headers / non-200 | TR-T123-10 to 12, 36, 37 | All killed |
| AC5 stream abort on leave | TR-T123-9 | Killed |
| AC6 one-file fetch exception | TR-T123-23 (own), TR-T123-24 (inherited) | Killed |

### 4.3 Notable rows

- **TR-T123-15/16 (line endings):** killed by both the parser unit table and the lint fetch test.
- **TR-T123-19 (decoder not streaming):** killed by a test that splits a multi-byte `…` across two chunks.
- **TR-T123-31/32/33 (buffer/data lifecycle):** killed by split-chunk and multi-event cases.
- **TR-T123-36 (opened with no token):** killed directly against `openNotificationStream`.
- **TR-T123-37 (non-200 body read):** added in pass 2 to disambiguate "never read" from "read empty"; killed on both 401 and 503.
- **TR-T123-24 (lint exception also lifts EventSource):** inherited from the existing lint-pin test, killed.

## 5 · Notable implementation strengths

1. **Narrow transport exception.** Only `notificationStream.ts` calls `fetch`; `EventSource` and `WebSocket` remain banned everywhere; `.oxlintrc.json` names the override and its rationale.
2. **Token hygiene.** The token is read once from the in-memory store, placed in the `Authorization` header, never cached, never logged, never in the URL.
3. **Streaming SSE parser.** Uses `TextDecoder` in streaming mode and handles real edge cases: CRLF split across chunks, bare CR, optional leading space, comments, events split mid-data.
4. **Spec-faithful dispatch.** Only `event:notification` with valid JSON matching `InAppNotification` is shown; invalid events are dropped and reading continues.
5. **Screen lifecycle.** The stream is opened in a mount effect and aborted on cleanup; a late event after navigation renders nothing.
6. **De-duplication.** Arrivals and the late initial list are merged by `notificationUuid`, so an arrival is never listed twice.
7. **Body-dedup rendering.** Title is always shown; body is shown only when it differs, matching the live data and OQ-T123-2 (a).
8. **Boundary reuse.** `createNotificationsApi` uses the same session-boundary middleware pattern as payments; 401s are handled consistently.
9. **Equivalent mutant removed.** Before mutation, the parser's `:`-comment branch was removed because a `:` line falls out as an unknown field naturally (same fix as T114).
10. **Strong absence assertions.** Tests assert the positive state (list rendered, titles present) before asserting absence of duplicates, empty copy, etc.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T123 correctly implements R35 on the notification screen: unread notifications load through the generated client, and live arrivals stream in via the one permitted `fetch`-based SSE reader, appear at the top, and are de-duplicated. The token is handled securely, the parser follows the SSE spec, and the screen lifecycle is clean. The test suite is comprehensive and the mutation harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **Whole suite** | 3839 / 3839 |
| **Harness (independent run)** | 36 / 36 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
