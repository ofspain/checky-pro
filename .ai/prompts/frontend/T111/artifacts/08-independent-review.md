<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T111 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T111 — HELD before attestation is neutral (`tasks.md:209`, R56, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

> **Note:** The instruction named `03-design-challenge.md`; T111's Phase 3 artifact already exists. This is the Phase 8 independent review, the natural next step after Phase 7.

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx` | **12 / 12 passed** |
| `vitest run` (all invoice suites) | **78 / 78 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3666 / 3666 passed**, 95 files |
| `python3 -I .ai/prompts/frontend/T111/artifacts/07-mutation-harness.py` | **10 / 10 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3666 / 3666**, up by 12 tests from the T110 baseline of 3654, matching the new T111 suite.

## 2 · What the implementation does

### 2.1 `paymentState.ts`

- Adds `statusKey(state, receiptUuid)` function.
- For HELD with `receiptUuid === null`, returns `paymentState.heldNoReceipt`.
- For HELD with a non-null `receiptUuid` or any other state, returns the existing `STATUS_KEYS[state]`.

### 2.2 `InvoiceDetailScreen.tsx`

- Extends the `Payment` type with `receiptUuid: string | null`.
- `readPayments` validates `receiptUuid` the same way as `reorgedAt`: absent → null; string → kept; other → fail whole read.
- Passes `receiptUuid` to `PaymentEntry`.
- T110's announcement now calls `statusKey(payment.state, payment.receiptUuid)` so polled HELD-without-receipt announcements use the neutral words.

### 2.3 `PaymentEntry`

- Accepts `receiptUuid` and uses `statusKey(state, receiptUuid)` for the status line.

### 2.4 `catalogue.ts`

- Adds `paymentState.heldNoReceipt: 'On hold, no receipt issued'`.

### 2.5 Test suite

- `heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx` with 12 tests.
- Asserts the live T108 no-receipt HELD body reads "On hold, no receipt issued".
- Asserts HELD with a receipt still reads "On hold".
- Scans entry text and attributes for forbidden reason words.
- Asserts the blocked sender's `fromAddress` appears nowhere on the screen.
- Asserts polling from SEEN to held-without-receipt announces the neutral words once.

## 3 · Test manifest

The named suite contains **12 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | Live no-receipt HELD body reads "On hold, no receipt issued"; absent `receiptUuid` reads as none issued. |
| AC2 | 4 | No forbidden reason words in entry text or attributes; blocked sender address not shown anywhere on screen. |
| AC3 | 2 | HELD with `receiptUuid` still reads "On hold"; other states keep their words regardless of receipt. |
| AC4 | 2 | Non-string/non-null `receiptUuid` fails the whole read. |
| AC5 | 2 | Frozen words pinned; `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **10 / 10 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T111-1 | Canary: no neutral words at all | Killed |
| TR-T111-2 | Every HELD is neutral, receipt or not | Killed |
| TR-T111-3 | Any state with no receipt is neutral | Killed |
| TR-T111-4 | The words hint at a reason | Killed |
| TR-T111-5 | The sender's address is shown | Killed |
| TR-T111-6 | An absent `receiptUuid` is not read as none | Killed |
| TR-T111-7 | Numbers and booleans accepted | Killed |
| TR-T111-8 | Objects accepted | Killed |
| TR-T111-9 | The announcement ignores the receipt | Killed |
| TR-T111-10 | The entry is never told of a receipt | Killed |
| TR-T111-11 | A null `receiptUuid` is read as a receipt | Killed |

## 5 · Notable implementation strengths

### 5.1 Single source of truth for HELD words

`statusKey` is the only place that decides HELD's status key, used by both `PaymentEntry` and T110's announcement. This guarantees consistency.

### 5.2 Reader follows established pattern

`receiptUuid` is validated identically to `reorgedAt`: absent → null, string → kept, anything else → fail. This keeps the reader predictable.

### 5.3 Strong neutral-copy scan

AC2 scans both entry text and all attributes for forbidden words ("block", "sanction", "screen", "compliance", "risk", "flag", "reason", "pending").

### 5.4 Blocked sender address excluded

The test asserts the real `fromAddress` from the live T108 body does not appear anywhere in `document.body.textContent` or attributes.

### 5.5 Receipt presence does not affect non-HELD states

`statusKey` returns the existing key for all non-HELD states, so SEEN/FINALIZED/ATTESTED wording is unchanged.

### 5.6 Announcement consistency

T110's polling announcement automatically picks up the neutral HELD words because it uses `statusKey`.

### 5.7 Dependent suites updated

T105, T108, and T110 assertions that pinned a no-receipt HELD's exact words were updated to match the new copy, with comments noting the T111 change.

## 6 · Deviations from the frozen brief

None observed. Option (a) was chosen for OQ-T111-1 as proposed.

## 7 · Conclusion

T111's implementation correctly adds receipt-aware HELD status, keeps the copy neutral and reason-free, and updates dependent suites consistently. The whole suite is green at 3666 / 3666, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 12 / 12 |
| **All invoice suites** | 78 / 78 |
| **Whole suite** | 3666 / 3666 |
| **Harness (independent run)** | 10 / 10 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
