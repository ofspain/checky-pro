<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T102 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T102 — Expired invoice (`tasks.md:197`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: trusting the server's expiry state and hiding the payment address for EXPIRED

T102 is a small, state-driven UI change: the detail screen hides the "Pay to" address when the invoice state is `EXPIRED`. The main concerns are (1) the owner decision to hide the address rather than warn, and (2) ensuring the state is read from the server body and never derived from the client's clock.

---

## 2 · Findings

### 2.1 · OQ-T102-1 (hide Pay to on EXPIRED) is an owner decision that should be recorded

**Issue:** OQ-T102-1 proposes hiding the Pay to address for EXPIRED invoices because the address is unwatched after expiry. The alternative is to keep it with a warning line. The brief flags this as an owner item at Phase 4 but otherwise proceeds as if decided.

**Severity:** Medium — UX/policy decision.

**Evidence:**
- OQ-T102-1: "Hide 'Pay to' on an EXPIRED invoice. ... The alternative is to keep it with a warning line, which would need wording the spec does not define. Owner item at Phase 4."
- `payment-service/design.md:27`: once EXPIRED, the watch is unregistered.
- AC3: "An EXPIRED invoice is not shown as payable: its detail screen shows no 'Pay to' address."

**Recommended brief amendment:**
> Record the owner's explicit choice: hide Pay to for EXPIRED with no replacement warning. If the owner chooses the warning-line alternative, add the necessary catalogue key and AC before freezing.

---

### 2.2 · The state-must-come-from-body rule needs two explicit test cases

**Issue:** AC2 says the state is the server's and the client must not derive expiry from its clock. The brief should make this testable with two explicit cases: an OPEN invoice with a past `expiresAt` still reads "Open", and an EXPIRED invoice with a future `expiresAt` still reads "Expired".

**Severity:** Low — coverage clarity.

**Evidence:**
- AC2: "The state is the server's, never the client's clock. An OPEN invoice whose `expiresAt` has passed reads 'Open' ... an EXPIRED invoice whose `expiresAt` is in the future still reads 'Expired'."
- Constraint: "The state comes from the body only; no `Date.now()` and no comparison with `expiresAt`."

**Recommended brief amendment:**
> Add two explicit test cases under AC2:
> - OPEN invoice with `expiresAt` in the past → state label is "Open".
> - EXPIRED invoice with `expiresAt` in the future → state label is "Expired".
> Both cases assert the screen does not call `Date.now()` or compare dates.

---

### 2.3 · The list's EXPIRED handling should be re-tested, not assumed

**Issue:** AC1 says EXPIRED reads "Expired" in both the list and the detail. The list already handled EXPIRED in T98, but T102 is the task that owns the live EXPIRED body. The brief should confirm the list test uses a real EXPIRED invoice body, not just trust T98.

**Severity:** Low — regression prevention.

**Evidence:**
- AC1: "An EXPIRED invoice reads 'Expired', never 'Open', in the list and on its detail screen, from the live EXPIRED body."
- T98 scope: already showed states by name, including EXPIRED.

**Recommended brief amendment:**
> Add a T102 test case that renders the invoice list with one EXPIRED invoice and asserts the state cell reads "Expired" from the catalogue key. This pins the list behaviour against the live body for this task.

---

### 2.4 · The Pay-to-hide condition must not be broadened accidentally

**Issue:** The constraint says the condition must read `invoice.state === 'EXPIRED'`, not "not OPEN". This is precise, but the brief should explain why HELD, PAID, UNDERPAID, and OVERPAID keep the address (merchant reconciling a payment needs it).

**Severity:** Low — implementation guidance.

**Evidence:**
- Constraint: "The condition reads `invoice.state === 'EXPIRED'`, not 'not OPEN': PAID, UNDERPAID, OVERPAID and HELD keep the address."
- AC3: "Every other state keeps it."

**Recommended brief amendment:**
> State the rationale in the brief: OPEN, PAID, UNDERPAID, OVERPAID, and HELD all keep Pay to because the merchant may still need the address for payment or reconciliation. EXPIRED alone hides it because the watch is unregistered.

---

### 2.5 · Existing suites may assert Pay to on EXPIRED and need audit

**Issue:** The brief says "T98's and T100's suites unless a case asserts 'Pay to' on an EXPIRED invoice." This is a conditional edit. Before freezing, the owner/implementer must audit those suites to see if any EXPIRED test fixture renders the detail screen and asserts Pay to.

**Severity:** Low — test-maintenance.

**Evidence:**
- Brief "Files NOT to Modify": T98's and T100's suites unless a case asserts Pay to on EXPIRED.

**Recommended brief amendment:**
> Add an explicit instruction: audit T98 and T100 suites for any EXPIRED invoice body rendered on the detail screen. If found, update the assertion to expect no Pay to row. If not found, no suite edits are needed.

---

### 2.6 · No client-side expiry must be asserted, not just constrained

**Issue:** The constraint forbids `Date.now()` and date comparison, but the test should also assert this. A source scan or a test that stubs `Date.now()` and shows the rendered state does not change would strengthen the guarantee.

**Severity:** Low — defensive testing.

**Evidence:**
- Constraint: "The state comes from the body only; no `Date.now()` and no comparison with `expiresAt`."
- OQ-T102-2: "No client-side expiry."

**Recommended brief amendment:**
> Add an AC/test that stubs `Date.now()` to a different value and asserts the rendered state does not change for a fixed body. This proves the screen does not depend on the clock.

---

### 2.7 · "Blocked on Q2" in the task statement conflicts with proceeding

**Issue:** The task statement says "Blocked on Q2." The brief says "Nothing blocks." As with T98–T101, the brief should explain why Q2 is resolved.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Expired invoice.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., MERCHANT role and payments contract are available). If unresolved, do not freeze the brief.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T102-1 | Hide Pay to on EXPIRED | Needs owner confirmation at Phase 4. |
| OQ-T102-2 | No client-side expiry | Acceptable if tested. |
| OQ-T102-3 | EXPIRED → PAID transition on next read | Out of scope; T110 handles refetching. |

---

## 4 · Conclusion

T102 is a small, state-driven task. The brief is mostly complete, but the owner decision on hiding Pay to (OQ-T102-1) must be recorded, and the no-client-clock rule needs explicit test cases. Once those are clarified, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until OQ-T102-1 is owner-resolved and findings 2.2 and 2.6 (server-state test cases and no-clock assertion) are folded in. Findings 2.3–2.5 and 2.7 are lower priority but should be added if accepted.
