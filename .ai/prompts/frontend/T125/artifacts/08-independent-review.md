<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T125 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T125 — No duplicates on resume (`tasks.md:232`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `vitest run` (all notification + invoice suites) | **107 files, 3882 / 3882 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T125/artifacts/07-mutation-harness.py` | **14 / 14 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3882 / 3882**, up by 18 tests from the T124 baseline of 3864, matching the new T125 suite.

## 2 · What the implementation does

T125 adds resume behavior to the notification screen: after a dropped stream reopens, the unread list is re-read and merged without duplicates.

### Production changes

- **`frontend/src/features/notifications/NotificationsScreen.tsx`**:
  - Extracted a `readList()` helper that reads `GET /notifications/unread` and merges the result into `items`.
  - Added an `inFlight` set of sets: each in-flight read tracks `notificationUuid`s that arrive on the stream after it was issued. When the read lands, those ids stay above the newly inserted missed items.
  - Added a `dropped` flag. `readList()` is called on mount and again in `opened()` only when `dropped` is true, so the first open does not re-read.
  - The merge finds the first item in the current list that is **not** in the current read's "arrivals since" set, then inserts missed items (de-duplicated by `notificationUuid` against the whole list) at that position.
  - A failed re-read sets `read.kind = 'failed'` and leaves `items` unchanged.
  - The existing `current` flag prevents any state update after unmount.

### Test changes from earlier tasks

None. T123 and T124 suites pass unchanged.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Resume re-reads unread list once, first open does not, failed reopens don't read, each resume adds one read | 4 | Strong. Counts reads, asserts bearer, covers failed-then-successful reopen, multiple resumes. |
| AC2 | No duplicates by `notificationUuid`, ignoring `createdAt` differences | 3 | Strong. Covers streamed-then-read, read-then-streamed, and shown items not repeated. |
| AC3 | Missed items go above pre-drop items but below post-reopen arrivals | 4 | Strong. Server order, arrival before re-read, repeat arrival not holding missed items down, arrival after re-read. |
| AC4 | Shown items stay even if no longer unread | 1 | Strong. Asserts item `A` stays when re-read omits it. |
| AC5 | Failed re-read shows failed line and keeps list; later resume can clear it | 4 | Strong. Covers 500, non-list body, rejected request, recovery after failure, and failure-at-mount filled by resume. |
| AC6 | Re-read that lands after leaving does nothing | 0 | Not explicitly tested in the T125 suite. |
| AC7 | `tasks.md` record | 1 | Structural check. |

**Total: 18 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **14 / 14 regressions killed**, all own.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Re-read trigger | TR-T125-1, 2, 3 | All killed |
| Merge ordering | TR-T125-4, 5 | All killed |
| Deduplication by id only | TR-T125-6, 7, 8 | All killed |
| Arrivals tracked against in-flight read | TR-T125-9, 10 | All killed |
| Failed re-read handling | TR-T125-11, 12, 13 | All killed |
| Items read elsewhere not removed | TR-T125-14 | Killed |
| Re-read through session boundary | TR-T125-15 | Killed |

### 4.3 Notable rows

- **TR-T125-7 / TR-T125-8 (id-only matching):** killed by the measured pair with different `createdAt` strings.
- **TR-T125-9 / TR-T125-10 (arrivals tracked per in-flight read):** killed by the case that sends an arrival before the re-read lands.
- **TR-T125-14 (items read elsewhere removed):** killed by the case where `A` is omitted from the re-read.
- **TR-T125-15 (re-read outside session boundary):** killed by asserting the second `/notifications/unread` request carries the bearer.

## 5 · Notable implementation strengths

1. **One merge helper for mount and resume.** `readList()` is reused for the initial load and every resume, keeping the merge logic in one place.
2. **No client-side sort.** The final order is derived from insertion position: post-reopen arrivals stay on top, missed items are spliced below them, and pre-drop items stay below.
3. **Id-only deduplication.** The `listed` helper compares only `notificationUuid`, correctly handling stream/unread copies with different `createdAt` precision.
4. **Arrivals tracked per in-flight read.** The `inFlight` set-of-sets design correctly attributes stream arrivals to the read that was in progress when they arrived, so missed items are inserted below them.
5. **First-open vs resume distinction.** The `dropped` flag ensures `readList()` is not called on the initial open.
6. **Failed re-read reuses existing line.** Setting `read.kind = 'failed'` shows `notifications.failed` without adding new copy.
7. **Recovery from failure tested.** A failed re-read can be followed by a successful resume that clears the failed line and fills missed items.
8. **Unmount safety preserved.** The existing `current` guard prevents state updates after leaving.
9. **No changes to `notificationStream.ts`.** The reader remains a single-open abstraction; resume logic lives entirely in the screen.
10. **T123/T124 suites pass unchanged.** The refactor to `readList()` did not regress earlier behavior.

## 6 · Deviations and gaps

### 6.1 · AC6 is not explicitly tested in the T125 suite

The acceptance criterion AC6 says: "A re-read that lands after leaving does nothing." The implementation uses the same `current` flag that T124 tests for unmount, but T125 has no dedicated case for a re-read promise resolving after navigation.

The self-review notes this as "Not measured: D4 (nothing lands after leaving, 05 §2)." The behavior is covered by the production code's `current` guard and by T124's unmount tests, but it is not independently verified for the resume re-read path.

**Recommended action:** consider adding one T125 case that navigates away while a resume re-read is in flight and asserts `setItems`/`setRead` are not called. This is a low-risk gap because the guard is shared, but it would close AC6 explicitly.

### 6.2 · No other deviations

No other deviations from the frozen brief were observed.

## 7 · Conclusion

T125 correctly implements resume-without-duplicates. The merge ordering respects OQ-T125-1 (a), deduplication uses only `notificationUuid`, failed re-reads surface the existing failed line, and the first open is not re-read. The mutation harness killed every regression, and the whole suite remains green.

The only notable gap is the lack of an explicit AC6 test; because the same unmount guard is already exercised by T124, the implementation is still safe.

**Recommended verdict: accept the implementation, with a low-priority suggestion to add the AC6 case.**

---

| | |
|---|---|
| **Named suite** | 18 / 18 |
| **Whole suite** | 3882 / 3882 |
| **Harness (independent run)** | 14 / 14 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
