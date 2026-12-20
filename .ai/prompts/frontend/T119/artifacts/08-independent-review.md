<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T119 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T119 — Unknown token condition (`tasks.md:220`, `:181`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx` | **17 / 17 passed** |
| `vitest run` (all invoice suites) | **171 / 171 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3759 / 3759 passed**, 101 files |
| `python3 -I .ai/prompts/frontend/T119/artifacts/07-mutation-harness.py` | **13 / 13 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3759 / 3759**, up by 17 tests from the T116 baseline of 3742, matching the new T119 suite.

## 2 · What the implementation does

T119 adds the chain's confirmation count to a payment entry while the payment is still being confirmed, and hides it after finality.

### Production changes

- `features/invoices/InvoiceDetailScreen.tsx`:
  - Added `confirmations: number` to the `Payment` type.
  - `readPayments` now requires `confirmations` to be a non-negative integer; anything else fails the whole read.
  - Added a `COUNTING` constant for `['WATCHING', 'SEEN', 'CONFIRMING']`.
  - `PaymentEntry` now receives `confirmations` and renders a "Confirmations" field only when the state is counting, using `String(confirmations)` with no localization.
- `i18n/catalogue.ts`:
  - Added `invoice.confirmationsLabel: 'Confirmations'`.
- `src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`:
  - Added `invoice.confirmationsLabel` to the invoice key pin.

### Test changes from earlier tasks

- `paymentForwardPathRendersInOrder.test.tsx` (T105): `statusOf` was updated to expect `[paymentStateLabel, confirmationsLabel]` for counting states and to assert the count value; non-counting states still expect exactly `[paymentStateLabel]`.
- Other T106–T116 label-pin tests were updated to include the confirmations label only where appropriate; no pin was loosened.

### New test file

`features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx`:

- **17 vitest tests** across **5 ACs**.
- Uses verbatim live bodies from T105/T106/T108.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 5 | Reader rejects absent, string, negative, fractional, and null counts; whole read fails. |
| AC2 | 4 | Count shown exactly as its own digits for WATCHING-after-reorg, SEEN, CONFIRMING, and a large count. |
| AC3 | 5 | No count for FINALIZED, ATTESTED, HELD-after-FINALIZED, FINALIZED-with-nonzero-count (built), and CREATED. REACHED asserts status words first. |
| AC4 | 2 | Refresh changing only count updates it with no announcement; no "unknown token" copy in catalogue or on screen. |
| AC5 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **13 / 13 killable regressions killed** (canary scored apart).
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T119-1 | Canary: no count anywhere | Killed |
| TR-T119-2 | Count in every state | Killed |
| TR-T119-3 | WATCHING shows no count | Killed |
| TR-T119-4 | SEEN shows no count | Killed |
| TR-T119-5 | CONFIRMING shows no count | Killed |
| TR-T119-6 | FINALIZED shows its reset count | Killed |
| TR-T119-7 | Count localized | Killed |
| TR-T119-8 | Count off by one | Killed |
| TR-T119-9 | Count not checked at all | Killed |
| TR-T119-10 | Negative count accepted | Killed |
| TR-T119-11 | Fractional count accepted | Killed |
| TR-T119-12 | Count change announced | Killed |
| TR-T119-13 | Label invents unknown-token condition | Killed |
| TR-T119-14 | Count before status (inherited) | Killed |

## 5 · Notable implementation strengths

### 5.1 State-gated rendering

The `COUNTING` array makes the visibility rule explicit and easy to audit. A FINALIZED/ATTESTED/HELD payment never shows the count, even if the body carries a non-zero value.

### 5.2 Reader enforces contract

`confirmations` is required and validated as a non-negative integer. Any malformed payment fails the whole read, consistent with T100/T105's strict-reader rule.

### 5.3 Exact digit rendering

The count is rendered with `String(confirmations)`, avoiding localization. The large-count test (1,234,567) verifies this.

### 5.4 T110 announcement unchanged

The refresh diff still compares `state` only, so a count change updates the field silently without producing a status announcement.

### 5.5 Existing label pins updated, not loosened

`paymentForwardPathRendersInOrder.statusOf` now pins the exact label list for counting and non-counting states and checks the count value. Other older pins were similarly tightened.

### 5.6 No unknown-token UI invented

AC4 scans the entire catalogue and the rendered screen for "unknown token" and finds none.

### 5.7 REACHED guards

Absence cases assert the expected status text before asserting the count is missing, preventing blank-screen passes.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T119 correctly implements R39: the confirmation count is shown truthfully before finality and omitted afterwards, with no invented unknown-token condition. The reader is strict, the rendering is exact, and the existing label pins were updated without loosening. The test suite is green and the harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **All invoice suites** | 171 / 171 |
| **Whole suite** | 3759 / 3759 |
| **Harness (independent run)** | 13 / 13 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
