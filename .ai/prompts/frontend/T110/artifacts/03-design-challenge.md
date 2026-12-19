<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T110 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T110 — Live state update (`tasks.md:208`, R32) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding live polling without focus churn, leaks, or misleading announcements

T110 makes the invoice detail screen update while open by re-reading the invoice and payments on an interval. This introduces timing, lifecycle, accessibility, and correctness concerns that the brief only sketches. The two owner decisions (polling mechanism and announcement) dominate the design.

---

## 2 · Findings

### 2.1 · OQ-T110-1 (polling mechanism) is the dominant architectural decision

**Issue:** The brief proposes three mechanisms and recommends option (a): a 5-second interval while visible. This is simple but has ongoing request cost and must handle visibility, failures, unmount, and race conditions correctly.

**Severity:** High — architecture/scope decision.

**Evidence:**
- OQ-T110-1: options (a), (b), (c); proposed (a).
- Proposed rules: failure handling, no change, unmount, hidden tab.
- `agents.md:73-76`: state machine shown truthfully; receipt only from ATTESTED.

**Recommended brief amendment:**
> Lock option (a) with explicit rules:
> - Poll every 5 s while the screen is mounted and `document.visibilityState === 'visible'`.
> - Use the existing `api.GET` calls for invoice and payments (no new endpoint, no L6 exception).
> - On `visibilitychange` to visible, re-read immediately and reset the interval.
> - On `visibilitychange` to hidden, pause the interval but let any in-flight request complete; do not queue a new one.
> - On unmount, clear both the interval and any in-flight request tracking.
> - Make the interval duration a named constant (e.g., `POLL_INTERVAL_MS = 5000`) so tests can align fake timers without magic numbers.

---

### 2.2 · Concurrent reads can race and overwrite newer data

**Issue:** The invoice and payments reads are independent async calls. With polling, multiple pairs can be in flight. A slower older response could overwrite a newer one if the implementation simply replaces state on every resolution.

**Severity:** High — correctness risk.

**Evidence:**
- `InvoiceDetailScreen.tsx` currently sets state on each `GET` resolution without checking staleness beyond the `current` boolean.
- Proposed rule: "No change: no re-render that moves focus or resets anything."

**Recommended brief amendment:**
> Add a staleness guard: each read cycle (invoice + payments) is tagged with a monotonic counter or timestamp. When a response arrives, it is applied only if it is from the most recently started cycle. This prevents an old slow response from overwriting newer data.

---

### 2.3 · The 404 and deleted-invoice case is undefined

**Issue:** The current screen handles an initial 404 as "not found". With polling, a previously-found invoice could return 404 (deleted). The brief's failure rule says "keep the last good view" for network/5xx/bad-body, but 404 is a deterministic "not found".

**Severity:** Medium — edge case.

**Evidence:**
- Current code: 404 on initial load sets `invoiceRead` to `notFound`.
- Proposed rule: "A refresh fails (network, 5xx) — keep the last good view."

**Recommended brief amendment:**
> Define 404 behaviour on refresh: treat it like a failure and keep the last good view, or transition to `notFound`? Proposed: keep the last good view on refresh; the merchant is already looking at the invoice, and a transient 404 should not blank the screen. A separate task can decide whether to show a "no longer available" message.

---

### 2.4 · OQ-T110-2 (announcement) needs exact copy and trigger conditions

**Issue:** Option (a) proposes announcing changed payment status in the live region. The brief does not say what triggers an announcement, what the copy is, or whether invoice-state changes are announced too.

**Severity:** High — UX/accessibility decision.

**Evidence:**
- OQ-T110-2: options (a), (b); proposed (a).
- AC6: "a changed status is announced once; an unchanged one is not."
- `agents.md:94-97`: every screen announces async results through a live region.

**Recommended brief amendment:**
> Define the announcement:
> - Trigger: a payment's `state` or `reorgedAt` changes between two successful reads.
> - Copy: catalogue key `invoice.paymentStatusChanged` = "Payment status: {{status}}", where `status` is the new payment state's display text (e.g., "On hold").
> - Announce only payment status changes, not invoice state changes, to avoid double announcements when both update together.
> - Use the existing `StatusRegion` with `aria-live="polite"`.
> - Do not announce on initial load, only on change.
> - If multiple payments changed, announce each? Proposed: announce the first changed payment only to avoid a barrage; or announce none if the change is not user-facing. This needs owner decision.

---

### 2.5 · "No re-render that moves focus" needs a measurable rule

**Issue:** AC3 says "No change: no re-render that moves focus or resets anything." This is hard to test directly. A proxy is to assert that the heading does not receive focus again and that the active element is unchanged after an identical re-read.

**Severity:** Medium — test clarity.

**Evidence:**
- Proposed rules: "No change: no re-render that moves focus or resets anything."
- `InvoiceDetailScreen.tsx`: `headingRef.current?.focus()` runs in the initial `useEffect`.

**Recommended brief amendment:**
> Define the test: after a re-read that returns identical data, `document.activeElement` is unchanged and `headingRef.current` does not receive focus again. The implementation must not call `focus()` inside the polling effect.

---

### 2.6 · Fake-timer tests need deterministic sequencing of two async reads

**Issue:** Tests will use fake timers. Each poll tick triggers two parallel GETs. Assertions need to wait for both to settle. The test harness must control the mock fetch responses per tick.

**Severity:** Medium — test design.

**Evidence:**
- Brief "Files to Create": `paymentStateUpdatesWithoutReload.test.tsx`, using fake timers.
- AC1: "SEEN → FINALIZED → ATTESTED on successive reads appears with no reload."

**Recommended brief amendment:**
> Provide a test pattern: use `vi.useFakeTimers({ shouldAdvanceTime: true })`; make the mock fetch return a configurable sequence of invoice/payment bodies; advance timers by `POLL_INTERVAL_MS`; await both GET promises; assert the rendered state. Expose a helper like `tickToNextRead()` that advances time and flushes promises.

---

### 2.7 · The unmount and hidden-tab cases are critical for avoiding leaks

**Issue:** A 5-second interval that is not cleaned up will continue firing after navigation away, causing errors and wasted requests. A hidden tab that keeps polling also wastes resources.

**Severity:** High — correctness/performance.

**Evidence:**
- AC4: "A hidden tab makes no request; becoming visible re-reads at once."
- AC5: "After unmount, no request."

**Recommended brief amendment:**
> Require tests:
> - Advance timers after unmounting the root; assert `mockFetch` received no new calls.
> - Set `document.visibilityState = 'hidden'`, advance timers; assert no requests. Then set it to `'visible'` and dispatch `visibilitychange`; assert an immediate re-read.

---

### 2.8 · Re-reading both endpoints every tick doubles request volume

**Issue:** The brief proposes two GETs per 5 s. This is acceptable for launch but should be a deliberate, documented cost.

**Severity:** Low — operational note.

**Evidence:**
- OQ-T110-1 option (a): "Cost: two GETs per 5 s per open, visible detail screen."

**Recommended brief amendment:**
> Record the cost in the brief and note that future tasks (T123-T127 notification stream) may replace polling for a cheaper push model.

---

### 2.9 · The invoice state follow (OPEN → PAID) must be tested explicitly

**Issue:** AC1 says the invoice's state follows the payment's progression. The tests should assert both invoice and payment updates in the same scenario.

**Severity:** Low-Medium — test completeness.

**Evidence:**
- AC1: "SEEN → FINALIZED → ATTESTED on successive reads appears with no reload, using the live T105 bodies. The invoice's state follows (OPEN → PAID)."

**Recommended brief amendment:**
> Add an explicit assertion in the SEEN → FINALIZED → ATTESTED scenario: after the payment reaches ATTESTED, the invoice's displayed state is "Paid" (or whatever `STATE_KEYS.PAID` maps to).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T110-1 | Polling mechanism | Owner decision at Phase 4; proposed option (a). |
| OQ-T110-2 | Announcement of changed status | Owner decision at Phase 4; proposed option (a). |
| OQ-T110-3 | What to do on refresh 404 | Not addressed in brief. |
| OQ-T110-4 | Multiple payment changes announced | Not addressed if invoice has multiple payments. |

---

## 4 · Conclusion

T110 is the first task that introduces ongoing client-side polling and live-region announcements in the invoice detail screen. The brief's proposed option (a) for both decisions is sound but needs precise rules for staleness, visibility, unmount, failure handling, and announcement copy. The biggest risks are race conditions between concurrent reads and focus/announcement churn on no-op updates.

**Recommended verdict:** do not freeze the brief until OQ-T110-1 and OQ-T110-2 are owner-resolved and findings 2.2 (staleness guard), 2.4 (announcement copy), and 2.7 (leak/visibility tests) are clarified. Findings 2.3, 2.5, 2.6, 2.8, and 2.9 are lower priority but should be folded in if accepted.
