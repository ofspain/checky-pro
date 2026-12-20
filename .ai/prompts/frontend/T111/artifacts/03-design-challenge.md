<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T111 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T111 — HELD before attestation is neutral (`tasks.md:209`, R56, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing HELD's outcome without revealing why, while distinguishing receipt presence

T111 changes HELD's displayed copy based on whether a receipt was issued (`receiptUuid`). It must be neutral (no compliance reason, no blocked sender address) and must not break existing HELD tests that assumed a single "On hold" string. The design challenge is managing the new status-key function and updating dependent suites without scope creep.

---

## 2 · Findings

### 2.1 · OQ-T111-1 (wording) is a copy decision with broad test impact

**Issue:** The brief proposes two wording options. Option (a) changes the HELD status line to "On hold, no receipt issued" when `receiptUuid` is null. Option (b) keeps "On hold" and adds a separate field. Option (a) is simpler but requires updating every test that asserts HELD's exact status.

**Severity:** High — copy/scope decision.

**Evidence:**
- OQ-T111-1: options (a) and (b); proposed (a).
- AC1: "The live T108 body ... reads 'On hold, no receipt issued'."
- AC3: "HELD with a `receiptUuid` still reads 'On hold'."

**Recommended brief amendment:**
> Lock option (a): add catalogue key `paymentState.heldNoReceipt` = "On hold, no receipt issued". Use it for HELD payments whose `receiptUuid` is null. Keep `paymentState.held` = "On hold" for HELD payments with a non-null `receiptUuid`.

---

### 2.2 · `receiptUuid` must be added to the Payment reader

**Issue:** The reader currently does not read `receiptUuid`. T111 requires it to choose the correct HELD status. The reader rules are clear: absent/null → null; string → kept; other → fail whole read.

**Severity:** High — correctness.

**Evidence:**
- Brief "Reader": `receiptUuid` absent or null is null; string kept; anything else fails the whole read.
- AC4: "A `receiptUuid` that is neither a string nor null fails the read; an absent one reads as null."

**Recommended brief amendment:**
> Extend the `Payment` type and `readPayments` to include `receiptUuid: string | null`. Validate it the same way as `reorgedAt`: if present and not a string or null, fail the whole read; default absent to null.

---

### 2.3 · `paymentState.ts` needs a status-key function

**Issue:** `STATUS_KEYS` is currently a static record keyed by `PaymentState`. HELD's displayed key now depends on `receiptUuid`, so a static record is insufficient.

**Severity:** Medium — interface change.

**Evidence:**
- Brief "Files to Modify": "`paymentState.ts`, which gets a status-key function, because HELD's words now depend on `receiptUuid`."
- AC1 and AC3: HELD status depends on receipt presence.

**Recommended brief amendment:**
> Replace direct `STATUS_KEYS[state]` usage with a function `statusKey(state, receiptUuid)`:
> - For non-HELD states, return `STATUS_KEYS[state]`.
> - For HELD with `receiptUuid === null`, return `paymentState.heldNoReceipt`.
> - For HELD with `receiptUuid !== null`, return `paymentState.held`.
> Update `PaymentEntry` to use this function.

---

### 2.4 · Older suites must be updated where they assert HELD's exact status

**Issue:** T108's HELD cases (and possibly T105/T109) assert the status is "On hold". Under option (a), a no-receipt HELD now reads "On hold, no receipt issued". The brief mentions "The older suites in 00 §4" but does not enumerate them.

**Severity:** Medium — maintenance.

**Evidence:**
- Brief "Files to Modify": "The older suites in 00 §4, wherever they assert HELD's exact status."
- T108 test: `expect(fieldsOf(entry!)[0]![1]?.textContent).toBe(P.held);` will fail under option (a).

**Recommended brief amendment:**
> Identify and update:
> - `heldFromAnyStateShown.test.tsx`: change the expected HELD status text to "On hold, no receipt issued" for bodies without `receiptUuid`.
> - `heldNeverLabelledPending.test.tsx`: update the "On hold" count if it changes (it may stay at 2 if the invoice state still says "On hold").
> - `paymentForwardPathRendersInOrder.test.tsx`: the HELD case's status assertion.
> - `paymentStateUpdatesWithoutReload.test.tsx`: the HELD announcement line should use the new status words.
> Keep T108's ATTESTED-with-receipt body reading "On hold".

---

### 2.5 · Neutral-copy assertions need a tight forbidden-word list

**Issue:** AC2 lists forbidden words: "block", "sanction", "screen", "compliance", "risk", "flag", "reason", "pending". The test must scan the entry (or whole screen) for these. It must also ensure `fromAddress` is not shown.

**Severity:** Medium — test completeness.

**Evidence:**
- AC2: "the entry's text and attributes contain none of 'block', 'sanction', 'screen', 'compliance', 'risk', 'flag', 'reason' or 'pending'; the body's `fromAddress` appears nowhere on the screen."

**Recommended brief amendment:**
> Define the scan:
> - Combine entry text and all attribute values into one string, lower-case it, and assert none of the forbidden substrings appear.
> - Assert `fromAddress` is not present in `document.body.textContent` or attributes.
> - Use the live T108 body, which has a real `fromAddress` from the blocked sender.

---

### 2.6 · The T110 announcement must use the same status words

**Issue:** T110 announces "Payment status: {{status}}" where `status` comes from `STATUS_KEYS`. If HELD's status key changes based on `receiptUuid`, the announcement will automatically use the new words. This is consistent but should be verified.

**Severity:** Low — consistency check.

**Evidence:**
- Brief "Constraints": "Under (a) the T110 announcement uses the same status words, which is consistent by construction."
- T110 implementation: `t('invoice.paymentStatusChanged', { status: t(STATUS_KEYS[payment.state]) })`.

**Recommended brief amendment:**
> Add a T111 test that a no-receipt HELD arriving via T110's polling announces "Payment status: On hold, no receipt issued" exactly once.

---

### 2.7 · Receipt presence for non-HELD states is irrelevant

**Issue:** The status-key function will receive `receiptUuid` for every payment, not just HELD. For non-HELD states, the function should ignore it. The brief should make this explicit.

**Severity:** Low — interface clarity.

**Evidence:**
- AC3: "HELD with a `receiptUuid` still reads 'On hold'." (implies non-HELD states are unaffected)

**Recommended brief amendment:**
> State: `statusKey(state, receiptUuid)` ignores `receiptUuid` for all states except HELD. A FINALIZED or ATTESTED payment with a `receiptUuid` uses its existing status key unchanged.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T111-1 | HELD wording when no receipt | Owner decision at Phase 4; proposed option (a). |
| OQ-T111-2 | Exact set of older suites to update | Need to enumerate after implementation. |

---

## 4 · Conclusion

T111 is a small but invasive copy change: it adds `receiptUuid` to the reader, makes HELD's status conditional, and requires updates to several existing suites. The brief is sound if it locks option (a), defines the status-key function, and enumerates the dependent tests. The neutral-copy scan and `fromAddress` absence are important for R56 compliance.

**Recommended verdict:** do not freeze the brief until OQ-T111-1 is owner-resolved and findings 2.2 (reader extension), 2.3 (status-key function), and 2.4 (suite updates) are clarified. Findings 2.5–2.7 are lower priority but should be folded in if accepted.
