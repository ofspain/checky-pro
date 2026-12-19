<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T106 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T106 — Reorg CONFIRMING to SEEN (`tasks.md:203`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: rendering a reversal without inferring what the body does not say

T106 extends T105's payment section to show when a payment was moved backward by a chain reorganisation. The challenge is to add `reorgedAt` to the reader, surface it truthfully, and keep T105 green — without the UI deriving a previous state that the response does not carry.

---

## 2 · Findings

### 2.1 · OQ-T106-1 (naming the previous state) is the key owner decision

**Issue:** The brief proposes two options for the moved-back line. Option (a) says only that it moved back after a reorganisation and when. Option (b) names the previous state ("Moved back from Confirming"). Option (b) derives information from the current state plus the code's edge set, not from the contract, and becomes invalid if the payment later moves forward again.

**Severity:** High — copy/scope decision.

**Evidence:**
- OQ-T106-1: options (a) and (b); proposed (a).
- AC1: "a live-shaped CONFIRMING → SEEN body ... shows status Seen, Seen as the current step, and the moved-back line with its time."
- `agents.md:73-74`: the state machine is shown truthfully, with explicit reversal transitions.
- Brief: "No inference beyond what the body says."

**Recommended brief amendment:**
> Lock option (a): the line reads "Moved back after a chain reorganisation" followed by the timestamp. It does not name the previous state. Rationale: the contract's `PaymentResponse` carries no previous-state field, and a payment that reorged from CONFIRMING to SEEN and later advanced to CONFIRMING again would make "from Confirming" misleading.

---

### 2.2 · `reorgedAt` reader strictness may be too strict if the field is ever omitted

**Issue:** The brief says `readPayments` reads `reorgedAt` as "a string or null, else the read fails." If the backend omits `reorgedAt` entirely when null (rather than sending `null`), the reader would fail the whole payments read for every non-reorged payment. The T105 fixtures do include `reorgedAt: null`, but this is an implementation detail, not a contract guarantee.

**Severity:** Medium-High — correctness/regression risk.

**Evidence:**
- Brief "Files to Modify": "`readPayments` reads `reorgedAt`: a string or null, else the read fails."
- T105 test fixtures include `reorgedAt: null` on SEEN/FINALIZED/ATTESTED bodies.
- AC4: "A `reorgedAt` that is neither a string nor null fails the whole read."

**Recommended brief amendment:**
> Define the reader rule precisely:
> - If `reorgedAt` is present and is a string, keep it.
> - If `reorgedAt` is present and is `null`, keep it as `null`.
> - If `reorgedAt` is missing, treat it as `null` (absence means "not reorged").
> - If `reorgedAt` is any other type (number, object, etc.), fail the whole read.
> Add a test for a payment body with no `reorgedAt` key at all, rendering as if null.

---

### 2.3 · The moved-back line needs a stable label/value shape

**Issue:** The brief proposes a "Moved back" field with copy "Moved back after a chain reorganisation" and a timestamp. It does not say whether these are two separate fields (label + value) or one combined sentence, nor what the catalogue keys are.

**Severity:** Medium — UX/test clarity.

**Evidence:**
- Brief "Outputs": "a 'Moved back' field (proposed copy: 'Moved back after a chain reorganisation'), with the time as a `Timestamp`."
- AC1: "the moved-back line with its time."

**Recommended brief amendment:**
> Render the line as one `FieldListItem`:
> - Label: catalogue key `invoice.movedBackLabel` = "Moved back".
> - Value: the `Timestamp` for `reorgedAt`, with a preceding catalogue phrase `invoice.movedBackAt` = "after a chain reorganisation".
> Example DOM text: "Moved back after a chain reorganisation 19 Dec 2026, 18:51:48".
> Pin the phrase "after a chain reorganisation" verbatim in a frozen-copy test.

---

### 2.4 · `PaymentEntry` must receive `reorgedAt` as a prop

**Issue:** T105's `PaymentEntry` only receives `state`. T106 needs `reorgedAt` to decide whether to render the moved-back line. The prop surface is small but must be explicit.

**Severity:** Low-Medium — interface change.

**Evidence:**
- `InvoiceDetailScreen.tsx`: `<PaymentEntry key={payment.paymentUuid} state={payment.state} />`.
- Brief "Dependencies": `PaymentResponse.reorgedAt`, `state`; `PaymentEntry`.

**Recommended brief amendment:**
> Change `PaymentEntry` signature to `({ state, reorgedAt }: { state: PaymentState; reorgedAt: string | null })`. Pass `reorgedAt` from the mapped payment.

---

### 2.5 · T105 tests that assert exact entry fields will need updating

**Issue:** The brief notes that T105 suite and key pins may need updates where they assert an entry's exact fields. Specifically, tests that query the payment entry's children or assert no extra fields will break when the moved-back line is added.

**Severity:** Medium — maintenance/merge risk.

**Evidence:**
- Brief "Files to Modify": "the T105 suite and key pins where they assert an entry's exact fields."
- T105 tests use helpers like `statusOf(entry)`, `stepsOf(entry)`, and scan `entry.textContent` for key leaks.

**Recommended brief amendment:**
> Identify the T105 helpers/assertions that will change:
> - `statusOf` should continue to read only the first `FieldList` (status).
> - New helper `movedBackOf(entry)` reads the moved-back line when present.
> - The "no key name leaks" scan is unaffected because it searches the whole container text.
> - Add a T106 regression test that a non-reorged T105-style entry has no moved-back line, keeping T105 behaviour explicit.

---

### 2.6 · The test body for CONFIRMING → SEEN is synthetic and must be labelled

**Issue:** The live gap means CONFIRMING → SEEN cannot be produced on the local stack (FU-T105-1). The test body will be built from code. It must be clearly labelled as synthetic so future readers do not mistake it for a live fixture.

**Severity:** Low-Medium — documentation/test integrity.

**Evidence:**
- Brief "Open Questions": "CONFIRMING → SEEN cannot be produced on the stack (FU-T105-1, the confirmation race). The test body for it is built from the code and labelled."
- "Required Tests": "a CONFIRMING → SEEN body built from the code (00 §2), labelled as such."

**Recommended brief amendment:**
> Require a code comment on the synthetic fixture explaining: "Synthetic CONFIRMING → SEEN body. CONFIRMING is unreachable on the local stack due to FU-T105-1; this body is constructed from the measured SEEN shape plus `confirmedAt` and `reorgedAt` per 00 §2."

---

### 2.7 · Reorged payments that moved forward again need explicit coverage

**Issue:** AC3 says a reorged payment that has since moved forward still shows the line. This is important because the line records a historical event, not the current position. The test must assert the line appears even when the current state is no longer SEEN.

**Severity:** Medium — test completeness.

**Evidence:**
- AC3: "a reorged payment that has since moved forward still shows the line (the reversal happened). Its current step is its current state."

**Recommended brief amendment:**
> Add a test case: an ATTESTED payment with `reorgedAt` set (synthetic) shows ATTESTED as the current step AND the moved-back line. This distinguishes "current position" from "historical reversal".

---

### 2.8 · No second request and no live update are already satisfied by T105

**Issue:** T106 adds no new API call and no polling. The existing payments read is reused. The brief should make this explicit so the implementation does not accidentally add polling.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Inputs": "The existing payments read. No new request."
- Brief "Constraints": "No second request."
- Out of scope: "live updates (T110)."

**Recommended brief amendment:**
> State explicitly: T106 renders `reorgedAt` from the single existing payments read. No polling, refresh, or WebSocket is added.

---

### 2.9 · The line should appear for any non-null `reorgedAt`, regardless of current state

**Issue:** A payment could be HELD after a reorg, or ATTESTED after recovering from one. As long as `reorgedAt` is set, the reversal happened and should be shown. The brief implies this but should be explicit.

**Severity:** Low — edge case clarity.

**Evidence:**
- AC3: reorged payment moved forward still shows the line.
- AC5: HELD's own rendering is T108+, but a reorged HELD payment would still have `reorgedAt`.

**Recommended brief amendment:**
> Define: if `reorgedAt` is a non-null string, the moved-back line renders, regardless of whether the current `state` is on the forward path, HELD, or any other state. The line is independent of the forward-path position.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T106-1 | Does the moved-back line name the previous state? | Owner decision at Phase 4; proposed option (a). |
| OQ-T106-2 | Is a missing `reorgedAt` treated as null or a reader failure? | Contract/behaviour clarity needed. |
| OQ-T106-3 | Exact catalogue keys and sentence structure for the moved-back line | Stylistic; should be pinned before freeze. |

---

## 4 · Conclusion

T106 is a small, well-scoped extension of T105, but it carries a truthfulness requirement: the UI must show that a reversal happened without guessing where it came from. The brief is sound if it locks option (a) for the moved-back wording, clarifies reader strictness for missing `reorgedAt`, and adds explicit tests for forward-again and missing-field cases. Once OQ-T106-1 is resolved, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until OQ-T106-1 is owner-resolved and findings 2.2 (reader strictness), 2.3 (line shape), and 2.5 (T105 test updates) are clarified. Findings 2.4, 2.6–2.9 are lower priority but should be folded in if accepted.
