<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T126 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T126 — Stream auth without token in URL (`tasks.md:233`; R59, L6) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx` | **10 / 10 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `vitest run` (all notification + invoice suites) | **108 files, 3892 / 3892 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T126/artifacts/07-mutation-harness.py` | **12 / 12 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3892 / 3892**, up by 10 tests from the T125 baseline of 3882, matching the new T126 suite.

## 2 · What the implementation does

T126 removes the stream's special 401 handling and routes it through the tab's session boundary, unifying it with every other authenticated call.

### Production changes

- **`frontend/src/features/notifications/NotificationsScreen.tsx`**:
  - Removed the `'stopped'` live state; `Live` is now `'live' | 'reconnecting'`.
  - On `openNotificationStream` returning `'unauthorized'`, if `afterRenewal` is false, the screen calls `tabSessionBoundary(navigate).renew()`.
  - On renewal resolve, it sets `afterRenewal = true` and immediately calls `connect()` to reopen the stream. The new token is picked up automatically by `openNotificationStream`.
  - On renewal reject, it does nothing; the boundary navigates to sign-in (clean re-auth, R22).
  - If a 401 occurs straight after a successful renewal, `afterRenewal` is true, so the code treats it as a drop and schedules the next reconnect via `reconnectDelay(attempt)`. The schedule then resets after a good open.
  - Added `afterRenewal` flag. The Phase 7 self-review found that clearing it in `onOpen` was equivalent, so that clear was removed.
- **`frontend/src/i18n/catalogue.ts`** — removed the `notifications.stopped` key.

### Test changes from earlier tasks

- **`frontend/src/features/notifications/streamDropShowsReconnectingState.test.tsx`** (T124) — the two 401 cases in AC5 were re-pinned. They now assert that `accessToken.renew` is called once and the boundary signs the tab out (navigates to sign-in, clears token) instead of asserting the stopped line.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Stream 401 asks the tab boundary to renew; one renewal shared with list 401 | 1 | Strong. Both 401s result in exactly one `renew` call. |
| AC2 | Successful renewal reopens at once with new token; missed items caught up; schedule resets after backoffs; later 401 renews again | 4 | Strong. Bearer on reopened stream, reconnecting line clears, T125 merge works, schedule resets after renewal, second renewal after delay. |
| AC3 | Failed renewal is boundary's clean re-auth; rejection handled | 1 | Strong. Asserts no unhandled rejection, tab navigated to sign-in, no further opens. |
| AC4 | Renewed token still refused backs off, one renewal per step | 1 | Strong. No tight loop; schedule advances. |
| AC5 | Never a token in URL on any open; leaving during renewal reopens nothing | 2 | Strong. Every open checked for relative path + header, URL without token; unmount during renewal. |
| AC6 | `tasks.md` record | 1 | Structural check. |

**Total: 10 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **12 / 12 regressions killed**, all own.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Note on harness row count

The Phase 7 harness originally contained 13 non-equivalent regression rows plus the canary. Row **TR-T126-6** anchored the line `afterRenewal = false;` inside `onOpen`. The Phase 7 audit found that clearing `afterRenewal` in `onOpen` was an equivalent mutant (an opened stream can end only `dropped` or `aborted`, and a drop's backoff clears the flag), so the line was removed from production. As a result, the anchor for TR-T126-6 no longer matched.

For the independent run, **TR-T126-6 was removed from the harness** because it no longer targets existing code. The remaining 12 rows all killed.

### 4.3 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| 401 triggers renewal through boundary | TR-T126-1, 2 | All killed |
| Reopen after renewal | TR-T126-3, 4, 5, 12 | All killed |
| afterRenewal flag / backoff clearing | TR-T126-7, 8, 14 | All killed |
| 401 is a drop for catch-up | TR-T126-9 | Killed |
| Reconnecting line shown | TR-T126-10 | Killed |
| Rejected renewal handled | TR-T126-11 | Killed |
| Token never in URL | TR-T126-13 | Killed |

## 5 · Notable implementation strengths

1. **Unified 401 handling.** The stream now uses the same `tabSessionBoundary(navigate).renew()` as every other authenticated call, satisfying agents.md:64.
2. **No tight renewal loop.** The `afterRenewal` flag ensures a 401 immediately after a successful renewal is treated as a drop on the schedule, not an immediate re-renewal.
3. **Token still read from the seam on every open.** `openNotificationStream` calls `accessToken.current()` at open time, so the post-renewal reopen automatically uses the new token.
4. **URL guarantee preserved.** Every open uses the bare relative path `/notifications/stream`; the token is only in the `Authorization` header.
5. **Clean re-auth on rejection.** The screen does nothing on renewal rejection; the boundary navigates to sign-in, matching R22.
6. **One renewal per tab.** The list 401 and stream 401 share the same boundary renewal, as the AC1 case proves.
7. **Rejected renewal rejection handled.** The `.then(..., () => undefined)` ensures the rejected renewal does not become an unhandled rejection.
8. **T125 resume still works after renewal.** The AC2 case proves missed items are caught up once after a successful renewal reopen.
9. **Schedule resets after a good reopen, including after backoffs.** Row 14 kills the mutant that would prevent the reset.
10. **Dead state removed.** The `'stopped'` live state and `notifications.stopped` key are gone, since a 401 now either renews or signs out.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T126 correctly unifies stream 401 handling with the tab's session boundary. The stream renews through the boundary, reopens with the new token, never places the token in the URL, and avoids renewal loops by backing off after a post-renewal 401. The mutation harness killed every remaining regression, and the whole suite remains green.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 10 / 10 |
| **Whole suite** | 3892 / 3892 |
| **Harness (independent run)** | 12 / 12 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
| **Review artifact changed** | `07-mutation-harness.py`: removed stale TR-T126-6 row whose anchored line was removed as equivalent in Phase 7 |
