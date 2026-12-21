<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T126 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T126 — Stream auth without token in URL (`tasks.md:233`; R59, L6) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: wiring the fetch-based stream into the tab's session boundary so a 401 renews (or signs out) the same way every other authenticated call does

T126 removes the stream's special 401 handling. Instead of showing "Live updates have stopped.", a stream 401 asks the tab boundary to renew. On success the stream reopens with the new token; on failure the boundary runs its existing clean re-auth path. The challenge is keeping the stream's one-file `fetch` exception narrow while reusing the boundary, preventing renewal loops, and preserving the URL guarantee.

---

## 2 · Findings

### 2.1 · OQ-T126-1 must be locked to option (a): stream 401 asks the boundary to renew; on failure the boundary signs out cleanly

**Issue:** Option (a) removes the only half-session path left in the SPA. Option (b) would keep the T124 stop state and defer the renewal seam. Option (c) would skip the task entirely.

**Severity:** High — architecture/security decision.

**Evidence:**
- OQ-T126-1: options (a), (b), (c); (a) proposed.
- AC1: "A stream 401 asks the tab's boundary to renew, `tabSessionBoundary(navigate).renew()`."
- AC3: "Renewal fails → the boundary's clean re-auth runs, as for every other 401."
- agents.md:64: boundary owns renewal.
- R22: no half session.

**Recommended brief amendment:**
> Lock option (a). In `NotificationsScreen`, when `openNotificationStream` returns `'unauthorized'`, call `tabSessionBoundary(navigate).renew()`. On resolve, reopen the stream immediately with the new token (read anew from `accessToken.current()`). On reject, do nothing further; the boundary handles clean re-auth. Remove the `'stopped'` live state and the `notifications.stopped` catalogue key.

---

### 2.2 · OQ-T126-2 must be locked to option (a): a renewal whose token is still refused is treated as a drop on T124's schedule

**Issue:** A boundary renewal could resolve with a token that the notification service still rejects (e.g., clock skew, role mismatch, or a bug). Without a bound, the screen could renew-tight-loop.

**Severity:** High — correctness/anti-hammering.

**Evidence:**
- OQ-T126-2: options (a), (b); (a) proposed.
- AC4: "A second 401 right after a successful renewal does not loop. The reopen's 401 runs the same path once more, and a renewal that keeps resolving to a token the server refuses is bounded by T124's schedule."

**Recommended brief amendment:**
> Lock option (a). After a renewal success, reset the backoff attempt counter and reopen immediately. If that reopen also returns `'unauthorized'`, call `renew()` again, but only after applying T124's `reconnectDelay(attempt)` schedule. In other words, the second 401 is treated as a drop: schedule the next reconnect, increment the attempt, and when the timer fires the next open will again ask to renew. This gives one renewal attempt per backoff step, never a tight loop.

---

### 2.3 · The screen must call the boundary's `renew()` for every `'unauthorized'`, including no-token

**Issue:** `openNotificationStream` returns `'unauthorized'` both for an HTTP 401 and for no token held. Both should go through the boundary.

**Severity:** High — correctness.

**Evidence:**
- AC1: stream 401 asks boundary to renew.
- T123 D2 / T124 D1: no token also returns `'unauthorized'`.

**Recommended brief amendment:**
> In the connect loop, any `end === 'unauthorized'` calls `boundary.renew()`. Do not special-case "no token"; the boundary's `renew()` will reject and run clean re-auth.

---

### 2.4 · The stream must continue to read the token from the in-memory seam on every open

**Issue:** R59 requires the token in the header, never in the URL. After a successful renewal, the new token must be picked up automatically by `openNotificationStream`.

**Severity:** High — security.

**Evidence:**
- AC5: "Never a token in a URL, on every open, including the post-renewal reopen."
- T123 D2: token is read once per open from `accessToken.current()`.

**Recommended brief amendment:**
> `openNotificationStream` already reads `accessToken.current()` at the start of each call. Ensure no code passes a token into the stream path. The URL guarantee test should assert the post-renewal reopen also uses a relative path with `Authorization` header and no token in the URL.

---

### 2.5 · `notifications.stopped` becomes unreachable and should be removed

**Issue:** Under option (a), a stream 401 never produces the stopped state; it either renews or signs out. Keeping the key and rendering branch would be dead code.

**Severity:** Medium — cleanup.

**Evidence:**
- Brief "Files to Modify": `catalogue.ts`, only if `notifications.stopped` becomes unreachable.
- AC3: failed renewal runs boundary clean re-auth, not a stopped line.

**Recommended brief amendment:**
> Remove the `'stopped'` member from the `Live` union type, remove the `live === 'stopped'` render branch, and remove `notifications.stopped` from `catalogue.ts`. Update the key-pin test accordingly.

---

### 2.6 · T124's 401 cases must be re-pinned

**Issue:** T124 currently asserts that a 401 shows "Live updates have stopped." and never retries. Under T126, a 401 triggers renewal, and because production renewal rejects today, it triggers clean re-auth.

**Severity:** High — pin maintenance.

**Evidence:**
- Brief "Files to Modify": "T124's 401 cases, re-pinned."
- Consequence: "The T124 suite's two 401 cases ('stops, never retries') change meaning under (a)."

**Recommended brief amendment:**
> Update `streamDropShowsReconnectingState.test.tsx`:
> - The "401 on first open" case should assert that `tabSessionBoundary(navigate).renew()` is called and the boundary navigates to sign-in (clean re-auth), rather than asserting the stopped line.
> - The "401 on a reopen" case should assert the same.
> - The tests should stub `renew` to reject to match today's production behavior.

---

### 2.7 · The test must inject a resolving renewal through the tokens seam

**Issue:** Production `renew()` currently rejects. To test the success path, the test needs to make `renew()` resolve without changing production code.

**Severity:** Medium — test design.

**Evidence:**
- Constraint: "A resolving renewal is injected through the tokens seam, in the test only. Production keeps rejecting."

**Recommended brief amendment:**
> In the T126 test, create a fake `SessionBoundary` whose `renew()` resolves and whose `middleware` works like the real one. Pass it to `createNotificationsApi`. Assert that after a 401, `renew()` is called, the stream reopens with the new token, and the reconnecting line clears. Do not modify `auth/accessToken.ts` or `api/sessionBoundary.ts`.

---

### 2.8 · The measured 401 (with challenge header) must be used as a fixture

**Issue:** The boundary may look for a specific `WWW-Authenticate` challenge header. The test should use the real 401 response shape measured in Phase 0.

**Severity:** Low — fidelity.

**Evidence:**
- Constraint: "The measured 401 (with the challenge header) is a fixture."

**Recommended brief amendment:**
> Use the measured `Response` for 401 in both T124 re-pinned cases and T126 success/failure cases, including the challenge header.

---

### 2.9 · No two streams open during renewal

**Issue:** While `renew()` is in flight, the previous stream has already ended. The next stream should not start until `renew()` resolves. If `renew()` rejects, no new stream starts.

**Severity:** Medium — correctness.

**Evidence:**
- T124 D3: no two streams open at once.
- AC1: renewal joins one already in flight.

**Recommended brief amendment:**
> The connect loop awaits `boundary.renew()` before calling `openNotificationStream`. Do not start a new stream while renewal is pending. If renewal rejects, do not schedule a reconnect; let the boundary navigate.

---

### 2.10 · Fake timers and REACHED

**Issue:** Standard constraints from T124/T125.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "Fake timers as in T124. REACHED before every absence."

**Recommended brief amendment:**
> Use `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })`. For every assertion that a renewal did not happen, a URL has no token, or a stream did not reopen, first assert the positive state (the 401 was received, the reconnecting line was shown, etc.).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T126-1 | What a stream 401 does | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T126-2 | Renewal whose token is still refused | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T126 unifies stream 401 handling with the rest of the SPA by routing it through the session boundary. The key decisions are locking both open questions to option (a), removing the stopped state, re-pinning T124's 401 cases, and ensuring the URL guarantee holds on the post-renewal reopen. The biggest risks are a renewal tight-loop and accidentally leaving dead UI state.

**Recommended verdict:** do not freeze the brief until OQ-T126-1 and OQ-T126-2 are owner-resolved and findings 2.3–2.7 (renew for all unauthorized, token read anew, stopped removal, T124 re-pin, test injection) are clarified. Findings 2.8–2.10 are lower priority but should be folded in.
