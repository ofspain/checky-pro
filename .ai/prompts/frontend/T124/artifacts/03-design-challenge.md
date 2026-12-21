<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T124 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T124 — Reconnecting state (`tasks.md:231`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: turning a one-shot stream reader into a reconnecting live feed without leaking timers or state outside the screen's lifetime

T124 builds on T123's `openNotificationStream`. It must report *how* each stream ended, surface a reconnecting state, run a backoff reopen schedule, stop on 401, and cancel everything on unmount. The biggest risks are (a) observing "connected" too early or too late, (b) letting a scheduled reopen fire after the screen is gone, and (c) writing a backoff that is hard to drive with fake timers.

---

## 2 · Findings

### 2.1 · OQ-T124-1 must be locked to option (a): exponential backoff 1 s → 2 s → 4 s → 8 s → 16 s → 30 s, no limit while open

**Issue:** Option (a) matches the measured ~12 s outage and avoids hammering a recovering backend. Option (b) would retry too fast during long outages; option (c) would stop and require manual recovery.

**Severity:** High — behavior decision.

**Evidence:**
- OQ-T124-1: options (a), (b), (c); (a) proposed.
- AC3: "A drop is followed by a reopen, on the OQ-T124-1 schedule, each reopen a fresh request with the token read anew."
- Constraint: "The schedule is driven by fake timers in the suite. A real wait is never asserted."

**Recommended brief amendment:**
> Lock option (a). Define a pure scheduler `nextDelay(attempt)` that returns 1000, 2000, 4000, 8000, 16000, then 30000 for attempt ≥ 5. Reset `attempt` to 0 after any successful 200 response (i.e., after a notification arrives from a reopened stream). Drive the timer with `vi.useFakeTimers()` in tests.

---

### 2.2 · OQ-T124-2 must be locked to option (a): "Reconnecting…" clears when a reopened stream answers 200

**Issue:** Option (b) would clear the state optimistically on sending the reopen request, which could be false during an ongoing outage. Option (a) waits for proof.

**Severity:** High — UX decision.

**Evidence:**
- OQ-T124-2: options (a), (b); (a) proposed.
- AC4: "The state clears when the reopened stream answers 200 (OQ-T124-2). An arriving notification is the proof (00 §4)."
- FU-T124-1: backend will eventually send an initial SSE comment on open, making the clear immediate; until then, the first notification is the observable proof.

**Recommended brief amendment:**
> Lock option (a). When a notification arrives while the screen is in the reconnecting state, set the state back to loaded. Do not clear the state merely because a reopen request was sent. If a reopened stream answers 200 but stays quiet, "Reconnecting…" remains visible; this is acceptable per FU-T124-1.

---

### 2.3 · `openNotificationStream` must report *how* it ended

**Issue:** T123's reader resolves `void`. T124 needs to distinguish aborted, unauthorized, and dropped so the screen can decide whether to retry, stop, or ignore.

**Severity:** High — API change.

**Evidence:**
- AC1: "`openNotificationStream` resolves to one of: `aborted`, `unauthorized`, `dropped`."
- AC5: "A 401 stops reconnecting and shows 'Live updates have stopped.'"
- AC6: "Leaving the screen during a backoff cancels the timer."

**Recommended brief amendment:**
> Change the signature to:
> ```ts
> export type StreamResult = 'aborted' | 'unauthorized' | 'dropped';
> export async function openNotificationStream(
>   onNotification: (n: InAppNotification) => void,
>   signal: AbortSignal,
> ): Promise<StreamResult> { ... }
> ```
> - Return `'aborted'` when `signal.aborted` is true at exit (or the abort caused a `catch`).
> - Return `'unauthorized'` for an HTTP 401 response.
> - Return `'dropped'` for any other non-200, null body, `read()` error, `fetch()` rejection, or clean end-of-stream.

---

### 2.4 · The retry loop must live in `NotificationsScreen`, not in the reader

**Issue:** The reader should stay a single-open abstraction. The screen owns the lifetime and the schedule. Putting the loop inside the reader would make it harder to abort cleanly and test in isolation.

**Severity:** Medium — architecture.

**Evidence:**
- T123 D4: stream lives only while the screen is open.
- Constraint: "No state is set after unmount, including from a timer."

**Recommended brief amendment:**
> `NotificationsScreen` runs the loop:
> 1. On mount, start `openNotificationStream`.
> 2. Await its result.
> 3. If `'dropped'` and still mounted, set `read.kind = 'reconnecting'` and schedule a reopen after `nextDelay(attempt)`.
> 4. If `'unauthorized'`, set `read.kind = 'stopped'` and stop retrying.
> 5. If `'aborted'`, stop (screen left).
> 6. On a notification arriving, add it and set `read.kind = 'loaded'` (clears reconnecting). Reset `attempt` to 0.
> 7. On unmount, abort the current stream and clear any pending timeout.

---

### 2.5 · The backoff timer must be cancellable and testable

**Issue:** A `setTimeout` left running after unmount will call `setState` on an unmounted component and may issue a request after the screen is gone.

**Severity:** High — correctness.

**Evidence:**
- AC6: "Leaving the screen during a backoff cancels the timer: no request after unmount."
- Constraint: "No state is set after unmount, including from a timer."

**Recommended brief amendment:**
> Store the timeout id in a ref. In the effect cleanup, call `clearTimeout(timeoutRef.current)` and `controller.abort()`. In the timeout callback, check a mounted ref before calling `openNotificationStream`. Do not use `useEffect` dependencies that change between attempts; use a single effect with refs and a loop helper.

---

### 2.6 · No two streams may be open at once

**Issue:** If an abort races with a scheduled reopen, two `fetch` calls could be in flight.

**Severity:** High — correctness.

**Evidence:**
- Constraint: "Each reopen is one request. No two streams are ever open at once."

**Recommended brief amendment:**
> Each attempt creates its own `AbortController`. The screen holds only the controller for the *current* attempt. A new attempt is never started until the previous one has resolved (either naturally or via abort). The cleanup aborts the current controller and clears the pending timeout, so no overlap is possible.

---

### 2.7 · A 401 stops reconnecting; T127 will later replace the stop with renewal

**Issue:** Retrying a 401 would just repeat it. The screen must show a stopped state, but leave the door open for T127 to intercept.

**Severity:** Medium — scope guard.

**Evidence:**
- AC5: "A 401 stops reconnecting and shows 'Live updates have stopped.' T127 will replace this with a reopen after renewal."
- agents.md:64: boundary owns renewal; T124 does not renew.

**Recommended brief amendment:**
> On `'unauthorized'`, set `read.kind = 'stopped'` and do not schedule another reopen. Do not call the boundary's renewal here. The 401 path through `createNotificationsApi` will still be handled by the session boundary as before; the screen simply stops its own retry loop.

---

### 2.8 · The list already shown must stay visible during reconnecting

**Issue:** AC2 says the reconnecting line is in `StatusRegion`; the list stays. The screen must not hide entries when entering reconnecting state.

**Severity:** Medium — UX.

**Evidence:**
- AC2: "A drop shows 'Reconnecting…' in the `StatusRegion`, so it is announced. The list already shown stays."

**Recommended brief amendment:**
> The reconnecting line is rendered as an additional `Text` inside `StatusRegion` when `read.kind === 'reconnecting'`. The `EntryList` remains rendered based on `items.length`, independent of `read.kind`.

---

### 2.9 · T123's AC4 non-200 cases must assert the new return values

**Issue:** The reader now returns `'unauthorized'` for 401 and `'dropped'` for 503 (or other non-200). T123's tests should be updated to pin those return values.

**Severity:** Low-Medium — pin update.

**Evidence:**
- Brief "Files to Modify": "T123's AC4 non-200 cases, which now also assert the returned result."

**Recommended brief amendment:**
> In `addressPoisoningWarningOnReceipt.test.tsx` is unaffected. In `notificationArrivesInList.test.tsx` (T123), update the 401 and 503 direct-call cases to assert `openNotificationStream(...)` resolves to `'unauthorized'` and `'dropped'` respectively.

---

### 2.10 · New catalogue keys and key pin

**Issue:** Two new user-facing strings are needed.

**Severity:** Low — mechanics.

**Evidence:**
- Files to modify: `catalogue.ts`, the key pin.

**Recommended brief amendment:**
> Add `notifications.reconnecting: 'Reconnecting…'` and `notifications.stopped: 'Live updates have stopped.'` to `catalogue.ts`. Update the key-pin test to include both.

---

### 2.11 · The new suite must use fake timers for the schedule

**Issue:** Real waits would slow the suite and make timing fragile.

**Severity:** Low — test design.

**Evidence:**
- Constraint: "The schedule is driven by fake timers in the suite. A real wait is never asserted."

**Recommended brief amendment:**
> In `streamDropShowsReconnectingState.test.tsx`:
> - Use `vi.useFakeTimers()` before each case.
> - Drive the backoff with `vi.advanceTimersByTime(delay)`.
> - Assert the number of `/notifications/stream` requests after each delay.
> - On unmount, assert no additional request is made after advancing timers.

---

### 2.12 · REACHED before every absence

**Issue:** Standard vacuity guard.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> Every assertion that a reconnecting line is absent, a timer is cleared, or a request is not made must be preceded by a positive assertion that the prior state was reached (e.g., the reconnecting line was shown, the request count was N, the timeout existed).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T124-1 | Reopen schedule | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T124-2 | When "Reconnecting…" clears | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T124 is a lifecycle layer over T123. The key decisions are locking both open questions to option (a), changing `openNotificationStream` to return an end result, keeping the retry loop and backoff timer in the screen, and ensuring cleanup on unmount. The biggest risks are timer/state leaks after unmount and clearing the reconnecting state too optimistically.

**Recommended verdict:** do not freeze the brief until OQ-T124-1 and OQ-T124-2 are owner-resolved and findings 2.3–2.7 (reader result, screen loop, timer cancellation, no overlap, 401 handling) are clarified. Findings 2.8–2.12 are lower priority but should be folded in.
