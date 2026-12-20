<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T119 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T119 — Unknown token condition (`tasks.md:220`, `:181`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing the chain's confirmation count truthfully without inventing an unknown-token condition or implying finality is a count

T119 adds a "Confirmations" field to a payment entry while the payment is still being confirmed by the chain, and hides it once the payment is finalized or held. The design challenge is defining exactly which states show the count, making the reader require it, and updating all existing tests that pin the entry's field labels without loosening any of them.

---

## 2 · Findings

### 2.1 · OQ-T119-1 must be locked to option (a): show the count only before finality

**Issue:** The count is meaningful only while the payment is on chain but not yet finalized. After finality the backend resets it to 0 (FU-T119-1), so showing it would be misleading. CREATED has no on-chain transfer, so it never shows a count.

**Severity:** High — UX/scope decision.

**Evidence:**
- AC2: "a payment that is SEEN or CONFIRMING shows 'Confirmations' with the server's count, exactly. WATCHING after a reorg shows it too."
- AC3: "From FINALIZED on (FINALIZED, ATTESTED, HELD), no count is shown."
- OQ-T119-1: option (a) proposed; "a CREATED payment has no on-chain transfer, so it is never listed with a count."

**Recommended brief amendment:**
> Lock option (a). Define the count-showing states as `['WATCHING', 'SEEN', 'CONFIRMING']`. In `PaymentEntry`, render the confirmations field only when `state` is one of these. CREATED has no count. FINALIZED, ATTESTED, and HELD never show a count, even if the body carries a non-zero value (which would be a contract violation).

---

### 2.2 · The payment reader must require `confirmations` as a non-negative integer

**Issue:** AC1 says `confirmations` is required, a non-negative integer, and anything else fails the whole read. This means adding the field to the `Payment` type and validating it in `readPayments`.

**Severity:** High — correctness.

**Evidence:**
- AC1: "`confirmations` is required, a non-negative integer, and anything else fails the whole read (T105's rule)."

**Recommended brief amendment:**
> In `InvoiceDetailScreen.tsx`:
> - Add `confirmations: number` to the `Payment` type.
> - In `readPayments`, after parsing `state`, assert `typeof confirmations === 'number' && Number.isInteger(confirmations) && confirmations >= 0`.
> - Include `confirmations` in the returned object.
> This is consistent with the existing `tokenDecimals` validation pattern.

---

### 2.3 · The count must be rendered as exact digits

**Issue:** The constraint says the count is rendered as the integer's own digits, with no `Number` formatting that could localize it.

**Severity:** Low-Medium — locked rule.

**Evidence:**
- Constraint: "The count is rendered as the integer's own digits, with no `Number` formatting that could localise it."

**Recommended brief amendment:**
> Render `String(confirmations)` in the `FieldListItem`. Do not use `toLocaleString`, `Intl.NumberFormat`, or any other formatter.

---

### 2.4 · Existing T105–T116 tests that pin field labels exactly must be updated

**Issue:** Adding a new field changes the `dt` list for WATCHING, SEEN, and CONFIRMING entries. Tests that assert the exact list of labels will fail unless updated. The brief explicitly requires recording each change and not loosening any pin.

**Severity:** High — regression guard / test maintenance.

**Evidence:**
- Brief "Files to Modify": "any T105-T116 pin that lists an entry's field labels exactly: T105's `statusOf` expects a single `dt`. Each change is recorded, and none is loosened."
- `paymentForwardPathRendersInOrder.test.tsx` has `statusOf` asserting `dts.map(...)` equals `[en.invoice.paymentStateLabel]`.
- `reorgSeenToWatchingShownTruthfully.test.tsx`, `stateMachineShowsReorgReversalsTruthfully.test.tsx`, `heldFromAnyStateShown.test.tsx`, `heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx`, and `heldNeverLabelledPending.test.tsx` all inspect entry field labels.

**Recommended brief amendment:**
> For each affected test, update the expected label list to include `en.invoice.confirmationsLabel` when the state is WATCHING, SEEN, or CONFIRMING, and keep the stricter lists for other states. Record each change in a comment. Do not broaden assertions to "at least one label" or remove label checks.

---

### 2.5 · The T110 status-change announcement must stay unchanged

**Issue:** T110 announces status changes, not confirmation counts. A refresh that only changes the count but not the status should not produce an announcement. This should be preserved.

**Severity:** Low — scope guard.

**Evidence:**
- Constraint: "The announcement (T110) is unchanged: it announces status changes, not counts."

**Recommended brief amendment:**
> Confirm that `REFRESH_INTERVAL_MS` polling and the status-change diff logic in `InvoiceDetailScreen.tsx` continue to compare only `state`. Do not add `confirmations` to the diff key.

---

### 2.6 · No unknown-token condition UI is introduced

**Issue:** R39's original wording mentions an unknown token condition, but the MVP has no UI for it. The catalogue and screen must not invent "unknown token" copy.

**Severity:** Medium — scope guard.

**Evidence:**
- AC4: "No unknown-token condition is shown or invented. No 'unknown token' copy exists in the catalogue or on screen."
- Brief "Scope / Out": "any unknown-token UI, which the MVP has no condition for."

**Recommended brief amendment:**
> Add an assertion that scans `catalogue.ts` and the rendered invoice detail for the phrase "unknown token" (case-insensitive) and finds none. Do not add any catalogue key containing "unknownToken".

---

### 2.7 · The catalogue needs a confirmations label

**Issue:** A new field needs a label key.

**Severity:** Low — mechanics.

**Evidence:**
- Brief "Files to Modify": `i18n/catalogue.ts`, the key pin.

**Recommended brief amendment:**
> Add `invoice.confirmationsLabel: 'Confirmations'` to `catalogue.ts`. Add the key to the design-system key pin in `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`.

---

### 2.8 · REACHED assertions for absence cases

**Issue:** AC3 tests that the count is absent for FINALIZED/ATTESTED/HELD. The constraint says each absence case must first assert its status words, so the test does not pass on a blank entry.

**Severity:** Low — vacuity guard.

**Evidence:**
- Constraint: "REACHED: each absence case asserts its status words first."

**Recommended brief amendment:**
> For every FINALIZED/ATTESTED/HELD absence case, assert the expected status text is visible before asserting the Confirmations label is absent.

---

### 2.9 · Out-of-scope items must stay out

**Issue:** The brief lists a "required" count (T120), FU-T119-1 backend fix, and unknown-token UI as out of scope. T119 should not add a "required confirmations" count or any backend-related logic.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope / Out": required count (T120), FU-T119-1, unknown-token UI.

**Recommended brief amendment:**
> State explicitly: T119 does not show a "required" or "target" confirmation count; it only shows the server's current count. It does not wait for or simulate the backend fix to `confirmations` at FINALIZED.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T119-1 | Which states show the count | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T119 is a small production change with a large test-maintenance surface. The main risk is updating the existing label-pin tests without loosening them. The brief should lock OQ-T119-1 to option (a), define the reader validation, and list the affected T105–T116 tests that will need updated label expectations.

**Recommended verdict:** do not freeze the brief until OQ-T119-1 is owner-resolved and finding 2.4 (affected label pins) is clarified with a concrete list of test updates. Findings 2.2, 2.3, 2.5, 2.6, 2.7, 2.8, and 2.9 are lower priority but should be folded in if accepted.
