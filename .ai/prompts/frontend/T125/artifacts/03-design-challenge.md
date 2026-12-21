<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T125 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T125 — No duplicates on resume (`tasks.md:232`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: merging a fresh unread list into a list that already contains pre-drop and post-reopen items, without sorting client-side

T125 builds on T123 and T124. After a drop and reopen, the screen must re-read `GET /notifications/unread`, merge the result with what is already shown, and place missed items in the correct position — all without a client-side sort and without removing items that are no longer unread elsewhere.

---

## 2 · Findings

### 2.1 · OQ-T125-1 must be locked to option (a): missed items go above pre-drop items but below post-reopen stream arrivals

**Issue:** Option (a) keeps newest-on-top semantics while respecting the server's order. Option (b) would bury missed items below everything already shown. Option (c) would require client-side sorting, which T123 froze because the two paths use different `createdAt` precision.

**Severity:** High — behavior and ordering decision.

**Evidence:**
- OQ-T125-1: options (a), (b), (c); (a) proposed.
- L8: "the server's words and order. T123 froze **no client sort**."
- AC3: "Missed items take their place per OQ-T125-1."
- Measured data (00 §3): the same notification appears in stream and unread copies with different `createdAt` strings.

**Recommended brief amendment:**
> Lock option (a). Maintain a snapshot of the items shown **before the drop**. When a reopen's `onOpen` fires, mark that a resume is in progress. When the re-read of `/notifications/unread` lands, insert its items (in server order) directly above the pre-drop snapshot but below any items that arrived on the reopened stream before the re-read completed. De-duplicate by `notificationUuid` against both the pre-drop snapshot and the post-reopen arrivals.

---

### 2.2 · OQ-T125-2 must be locked to option (a): a failed re-read shows the existing failed line and keeps the list

**Issue:** Option (b) would silently hide missed items. Option (a) surfaces the failure without discarding what is already visible.

**Severity:** Medium — UX decision.

**Evidence:**
- OQ-T125-2: options (a), (b); (a) proposed.
- AC5: "A failed re-read per OQ-T125-2."
- AC4: "Shown items stay."

**Recommended brief amendment:**
> Lock option (a). If the re-read returns a non-200, a non-array body, or any item fails validation, set `read.kind = 'failed'` (if not already) and leave `items` unchanged. The `notifications.failed` line already rendered by T123/T124 is reused.

---

### 2.3 · The re-read must only happen on `onOpen` after a drop, not on the first open

**Issue:** The first open already loaded unread notifications on mount. Re-reading on first `onOpen` would issue a duplicate request and could cause ordering glitches.

**Severity:** High — correctness.

**Evidence:**
- AC1: "On `onOpen` *after a drop*, and not on the first open, the screen reads `GET /notifications/unread` once."
- T124 D3: "a resume is an `onOpen` after a drop."

**Recommended brief amendment:**
> Add a `hasOpened` boolean ref. The first `onOpen` sets it to `true` and does not re-read. Every subsequent `onOpen` triggers one re-read of `/notifications/unread`.

---

### 2.4 · The merge must preserve stream arrivals that land before the re-read

**Issue:** While the re-read is in flight, the reopened stream may deliver notifications. Those arrivals should stay at the very top. The missed items from the re-read should be inserted below them.

**Severity:** High — correctness.

**Evidence:**
- OQ-T125-1 (a): missed items go "below anything that arrived on the reopened stream before the re-read landed."
- AC2: "No duplicates, by `notificationUuid` only, whichever way an item came."

**Recommended brief amendment:**
> Snapshot `items` into `preDropItems` when the drop is detected (i.e., when `openNotificationStream` resolves to `'dropped'`). When the re-read lands, build the new list as:
> ```
> [postReopenArrivals (minus duplicates from re-read),
>  ...re-read items not in preDropItems and not in postReopenArrivals,
>  ...preDropItems]
> ```
> This keeps post-reopen arrivals newest, missed items next, and pre-drop items below, all in server order within each group.

---

### 2.5 · De-duplication must use only `notificationUuid`, not `createdAt`

**Issue:** The measured copies of the same notification have different `createdAt` strings. Comparing whole objects would falsely treat them as different.

**Severity:** High — correctness.

**Evidence:**
- AC2: "No duplicates, by `notificationUuid` only, whichever way an item came: stream then re-read, re-read then stream, or both with different `createdAt` strings."
- Constraint: "The measured copies are fixtures. The stream and unread copies of `f7116b0a-…`, with their different `createdAt`, are used verbatim."

**Recommended brief amendment:**
> The deduplication helper must compare only `notificationUuid`. If an id from the re-read already exists in the current list (from any source), drop the re-read copy. If a stream arrival's id already exists in the re-read result, drop the arrival.

---

### 2.6 · A re-read that lands after leaving must do nothing

**Issue:** The re-read promise resolves asynchronously. If the user navigates away before it resolves, `setItems` and `setRead` must not be called.

**Severity:** Medium — correctness.

**Evidence:**
- AC6: "A re-read that lands after leaving does nothing."
- T124 constraint: "No state is set after unmount."

**Recommended brief amendment:**
> Use the existing `current` flag. In the re-read `.then` callback, return immediately if `current` is false. The same guard applies to the stream `onNotification` callback.

---

### 2.7 · No client-side sort

**Issue:** T123 froze no client sort. The merge must rely on the order of three known segments rather than sorting by `createdAt`.

**Severity:** Medium — architecture.

**Evidence:**
- L8: T123 froze no client sort.
- OQ-T125-1 (c) rejected because `createdAt` precision differs.

**Recommended brief amendment:**
> Do not call `.sort()` on `items`. The final order is derived from the order of insertion: post-reopen arrivals (newest), then re-read items in server order, then pre-drop items in their previous order.

---

### 2.8 · Failed re-read should not overwrite a loaded state if no new failure is visible

**Issue:** If the initial unread read succeeded, `read.kind` is `'loaded'`. A subsequent re-read failure should still show the failed line. If the initial read already failed, the failed line is already visible; the re-read failure should not change anything.

**Severity:** Low — UX consistency.

**Evidence:**
- AC5: "Show the existing line, 'Your notifications could not be loaded.', and keep the list."

**Recommended brief amendment:**
> On re-read failure, unconditionally set `read.kind = 'failed'`. Because `StatusRegion` renders `notifications.failed` whenever `read.kind === 'failed'`, the line will be shown regardless of prior state.

---

### 2.9 · Call census pin

**Issue:** The re-read adds a second call to `/notifications/unread` in the same screen session. Any test that pins the number of calls per file must be updated.

**Severity:** Low — mechanics.

**Evidence:**
- Brief "Files to Modify": "the call census, if it counts reads per file."

**Recommended brief amendment:**
> After implementation, update any call-census test that counts `GET /notifications/unread` calls from `NotificationsScreen`. The count is now per session and may vary (one on mount, plus one per resume).

---

### 2.10 · REACHED before every absence

**Issue:** Standard vacuity guard.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> For every assertion that a missed item is absent or that an item is not duplicated, first assert the positive state (list rendered, expected items present). For assertions about order, first assert the boundaries (top and bottom items) before asserting middle positions.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T125-1 | Where missed items go | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T125-2 | Failed re-read behavior | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T125 is a merge-ordering layer over T124. The key decisions are locking both open questions to option (a), tracking a pre-drop snapshot, and inserting the re-read result between post-reopen arrivals and pre-drop items. The biggest risks are incorrectly triggering the re-read on first open, sorting client-side, and setting state after unmount.

**Recommended verdict:** do not freeze the brief until OQ-T125-1 and OQ-T125-2 are owner-resolved and findings 2.3–2.7 (re-read trigger, merge order, deduplication, unmount guard, no sort) are clarified. Findings 2.8–2.10 are lower priority but should be folded in.
