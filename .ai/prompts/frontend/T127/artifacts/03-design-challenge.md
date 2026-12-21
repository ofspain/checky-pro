<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T127 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T127 — Stream reopens after renewal (`tasks.md:234`; R59, L18) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: how to test two renewal orderings without adding any production code

T126 implemented stream renewal. T127's proposed scope is test-only: pin the two orderings T126 left implicit — a stream 401 that joins an in-flight renewal, and an open stream that is not reopened by a renewal elsewhere. Because there is no production change under option (a), the tests become the specification, and the harness must mutate the existing T126 production lines to prove the cases are actually testing what they claim.

---

## 2 · Findings

### 2.1 · OQ-T127-1 must be locked to option (a): test only, no production change

**Issue:** Option (b) would require a proactive reopen event from the boundary. Option (c) would defer the task. Option (a) fills the remaining verification gaps with tests and leaves cross-tab wiring for task 33.

**Severity:** High — scope decision.

**Evidence:**
- OQ-T127-1: options (a), (b), (c); (a) proposed.
- Scope "In": "the named suite. No production change under OQ-T127-1 (a)."
- AC1-AC4 as in 01; AC2 explicitly says an open stream is not reopened.

**Recommended brief amendment:**
> Lock option (a). T127 adds only `streamReopensAfterRenewal.test.tsx`. No files in `frontend/src` are modified. The cross-tab half of L18 remains FU-T127-1 / task 33.

---

### 2.2 · AC1 must prove a stream 401 joins a renewal started by another call

**Issue:** T126 tested that a stream 401 and a list 401 together produce one renewal. T127 must isolate the ordering: the list's 401 starts the renewal first, and the stream's 401 arrives later, joining it.

**Severity:** High — test design.

**Evidence:**
- AC1: "A stream 401 that joins a renewal another call started reopens once, with that renewal's token, when it lands. It starts no second renewal."
- L18: single-flight renewal per tab.

**Recommended brief amendment:**
> In the test:
> 1. Hold the initial `GET /notifications/unread` response.
> 2. Let the stream open successfully first.
> 3. Land the held unread response as a 401 with the challenge header. The boundary middleware will call `renew()` and wait.
> 4. Fail the stream (or let it return 401) while the renewal is still in flight.
> 5. Assert `accessToken.renew` was called exactly once.
> 6. Resolve the renewal with `RENEWED`.
> 7. Assert the stream reopens exactly once, using `Bearer RENEWED`.
> 8. Assert the unread list is retried (also with the new token).

---

### 2.3 · AC2 must prove an open stream is not reopened by a renewal elsewhere

**Issue:** If another call renews while the stream is open, the screen must not abort the healthy stream just to switch tokens. SSE only checks the token at open time.

**Severity:** High — behavior pinning.

**Evidence:**
- AC2: "An open stream is not reopened by a renewal elsewhere. It keeps its connection, and its next open reads the new token."
- OQ-T127-1 (b) rejected because proactive reopen "buys nothing."

**Recommended brief amendment:**
> In the test:
> 1. Let the stream open with `TOKEN` and hold it open.
> 2. Trigger a renewal from another call (e.g., by landing a 401 on a held unread read, or by directly calling `tabSessionBoundary(navigate).renew()`).
> 3. Assert the stream is not reopened while healthy (`opens()` count stays 1).
> 4. Fail the stream.
> 5. Assert the scheduled reconnect opens with `Bearer RENEWED`.

---

### 2.4 · AC3 must cite T126 row 8

**Issue:** T126 already covered "leaving while a renewal is in flight reopens nothing." T127 should reference it rather than duplicate it, or duplicate it explicitly if required.

**Severity:** Low — consistency.

**Evidence:**
- AC3: "A renewal that lands after the stream has left reopens nothing (T126 row 8, cited)."
- Constraint: "Mutants live in production. With no production change, the harness mutates T126's lines..."

**Recommended brief amendment:**
> Include a brief AC3 case that navigates away while a renewal (started by another call) is pending, resolves the renewal after unmount, and asserts no new `/notifications/stream` request is made. This both documents the behavior and gives T127 its own coverage of the boundary's unmount guard.

---

### 2.5 · Tests must inject a successful renewal at the `accessToken.renew` seam

**Issue:** As in T126, production `renew()` rejects. Tests need a resolving path.

**Severity:** Medium — test mechanics.

**Evidence:**
- Constraint: "The successful renewal is injected at the `accessToken.renew` seam, as in T126."

**Recommended brief amendment:**
> Stub `accessToken.renew` with `vi.spyOn(accessToken, 'renew').mockImplementation(...)` that retains the new token and resolves. Do not modify `auth/accessToken.ts`.

---

### 2.6 · The harness must target T126 production lines

**Issue:** With no new production code, the mutation harness cannot introduce new mutants in new code. It must target the T126 lines that implement join, reopen, and token read anew.

**Severity:** Medium — harness design.

**Evidence:**
- Constraint: "Mutants live in production. With no production change, the harness mutates T126's lines that these cases claim: the join, the reopen, and the token read anew."

**Recommended brief amendment:**
> Define harness rows that:
> - Replace `tabSessionBoundary(navigate).renew()` with `accessToken.renew()` to break the "one per tab" join.
> - Remove the `connect()` call after a resolved renewal to break reopen.
> - Replace `accessToken.current()` in `notificationStream.ts` with a cached token to break "read anew."
> - Add a `controller.abort()` + `connect()` inside the renewal handler to break "open stream not reopened."

---

### 2.7 · Fake timers and REACHED

**Issue:** Standard T124 constraints apply.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "Fake timers as in T124. REACHED before every absence."

**Recommended brief amendment:**
> Use `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })`. For every assertion that no second renewal happened, a stream stayed open, or a token was not in a URL, first assert the positive state (the first open occurred, the renewal was asked, the new token was retained, etc.).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T127-1 | T127's scope | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T127 is a test-only pinning task. Under option (a), it adds no production code but provides critical coverage for two renewal orderings and the unmount-during-renewal case. The main design work is in the test harness: holding responses in the right order, injecting a resolving renewal, and defining harness rows that mutate the T126 lines the tests claim to cover.

**Recommended verdict:** lock OQ-T127-1 to option (a) and proceed. Findings 2.2–2.4 (AC1/AC2/AC3 test design) are the priority; findings 2.5–2.7 are mechanical and should be folded in.
