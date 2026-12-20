<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T112 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T112 — No receipt before attestation (`tasks.md:212`, R33, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving the absence of receipt UI before ATTESTED, even when the body carries a `receiptUuid`

T112 is a **test-only task**. No production code renders a receipt yet. The suite must prove that for every pre-ATTESTED payment state, the detail screen does not fetch a receipt, link to one, or leak the `receiptUuid` anywhere — even if a contract-violating body includes one. The challenge is making these negative assertions tight and covering both arrival and a refresh.

---

## 2 · Findings

### 2.1 · The suite must parametrise over all pre-ATTESTED states plus a contract-violating variant

**Issue:** AC1-AC3 must hold for CREATED, WATCHING, SEEN, FINALIZED, CONFIRMING, and HELD. Only SEEN, FINALIZED, WATCHING, and HELD are live; CREATED and CONFIRMING must be built. Additionally, AC2 requires a variant of each body with a fake `receiptUuid` injected.

**Severity:** Medium — test completeness.

**Evidence:**
- Brief "Inputs": live SEEN, FINALIZED, WATCHING, HELD bodies; built CREATED and CONFIRMING bodies; each body with a `receiptUuid` added for AC2.
- AC1-AC3: for each pre-ATTESTED state, no receipt request, no receipt link, no `receiptUuid` leakage.

**Recommended brief amendment:**
> Define the test matrix: six pre-ATTESTED states × {without receiptUuid, with contract-violating receiptUuid} = 12 primary cases, each run at arrival and after one T110 refresh. Label built bodies and contract-violating variants clearly.

---

### 2.2 · "No request under /api/v1/receipts/" needs precise counting

**Issue:** AC1 says the fetch mock must show zero requests to `/api/v1/receipts/`. The test must count only receipt endpoint requests, not confuse them with invoice/payments endpoints.

**Severity:** Low-Medium — test precision.

**Evidence:**
- AC1: "requests nothing under `/api/v1/receipts/` (counted on the fetch mock)."

**Recommended brief amendment:**
> Define the assertion: `mockFetch.mock.calls.filter(([input]) => new URL(input.url).pathname.startsWith('/api/v1/receipts/')).length` is 0 at arrival and after one refresh.

---

### 2.3 · "No `a[href*="receipts/"]`" should cover the whole rendered container

**Issue:** AC2 requires no anchor with a receipt href. The selector should be scoped to the rendered app, not the whole document (to avoid picking up unrelated links in jsdom).

**Severity:** Low — test precision.

**Evidence:**
- AC2: "has no `a[href*="receipts/"]`".

**Recommended brief amendment:**
> Define the assertion: `container.querySelector('a[href*="receipts/"]')` is null at arrival and after one refresh.

---

### 2.4 · `receiptUuid` leakage must be checked in text and attributes

**Issue:** AC3 says when the body carries a `receiptUuid`, it must not appear in any text or attribute. This includes the payment entry, the invoice section, status region, or any accessible name.

**Severity:** Medium — test completeness.

**Evidence:**
- AC3: "shows the `receiptUuid`, when the body carries one, in no text and no attribute."

**Recommended brief amendment:**
> Define the scan: collect `container.textContent` and all attribute values of every element in the container; assert the injected `receiptUuid` string appears in none of them.

---

### 2.5 · The refresh case tests T110's polling, not a manual reload

**Issue:** AC says "at arrival and after one refresh". The refresh must be driven by T110's polling interval, not by navigating or remounting. This ensures the guard holds during live updates.

**Severity:** Medium — test design.

**Evidence:**
- Brief "Acceptance Criteria": "For each pre-ATTESTED state, the detail screen, at arrival and after one refresh."
- Brief "Constraints": "No second request beyond T110's refresh."

**Recommended brief amendment:**
> Use fake timers and `vi.advanceTimersByTime(REFRESH_INTERVAL_MS)` to trigger one poll cycle. Provide the same body on the refresh response (or a body in the same state) and re-assert AC1-AC3.

---

### 2.6 · REACHED assertion prevents vacuity

**Issue:** A negative assertion could pass because the entry never rendered. The test must first assert the payment status rendered.

**Severity:** Low — vacuity guard.

**Evidence:**
- Brief "Acceptance Criteria": "REACHED first: the entry rendered its status."

**Recommended brief amendment:**
> Before each AC1-AC3 scan, assert that the payment entry shows the expected status text for that state (using existing catalogue keys, not restating their values).

---

### 2.7 · No production change expected

**Issue:** The brief explicitly says no production change. A failing case means the implementation accidentally added receipt-rendering code. The fix boundary must be clear.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope": "**No production change:** none renders a receipt."
- Brief "Files NOT to Modify": production code.

**Recommended brief amendment:**
> State: if any case fails, the cause is a production code change that introduced a receipt request, link, or `receiptUuid` display. The fix is to remove that production code, not to change the test.

---

### 2.8 · Do not restate FINALIZED or HELD wording

**Issue:** The REACHED assertion needs to check the status text without hardcoding it. It should use the catalogue keys via `t()` or reference the existing pinned strings.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Constraints": "Do not restate T105's FINALIZED words or T111's HELD words; cite them."

**Recommended brief amendment:**
> Use `en.paymentState.finalizedStatus` and `en.paymentState.heldNoReceipt` (or `en.paymentState.held` when receipt present) from the catalogue for REACHED assertions, with a comment citing T105/T111.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T112 is a focused, test-only regression guard. The brief is clear if it pins the 12-case matrix, the refresh mechanism, and the leakage scan. No production change is expected. Once the test structure is explicit, the brief can be frozen.

**Recommended verdict:** freeze the brief after clarifying findings 2.1 (test matrix), 2.4 (leakage scan), and 2.5 (refresh via T110). Findings 2.2, 2.3, 2.6, 2.7, and 2.8 are lower priority but should be folded in if accepted.
