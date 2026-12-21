<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T121 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T121 — Address-poisoning warning on payment (`tasks.md:225`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx` | **19 / 19 passed** |
| `vitest run` (all invoice suites) | **201 / 201 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3789 / 3789 passed**, 103 files |
| `python3 -I .ai/prompts/frontend/T121/artifacts/07-mutation-harness.py` | **11 / 11 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3789 / 3789**, up by 19 tests from the T120 baseline of 3770, matching the new T121 suite.

## 2 · What the implementation does

T121 adds a server-driven address-poisoning warning to flagged payment entries.

### Production changes

- `features/invoices/InvoiceDetailScreen.tsx`:
  - Added `addressPoisoningFlag: boolean` to the `Payment` type.
  - `readPayments` now requires `addressPoisoningFlag` to be a boolean; anything else fails the whole read.
  - Passed the flag to `PaymentEntry`.
  - `PaymentEntry` conditionally renders a `Text` warning at the top of the entry when the flag is true, before the `FieldList`.
- `i18n/catalogue.ts`:
  - Added `invoice.addressPoisoningWarning` with the approved copy.
- `src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`:
  - Added `invoice.addressPoisoningWarning` to the invoice key pin.

### Test changes from earlier tasks

None of the existing T105–T120 pins were loosened. The whole suite remained green without modifying older tests; the new warning is naturally exercised by the discrepancy tests as an inherited kill.

### New test file

`features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx`:

- **19 vitest tests** across **6 ACs**.
- Uses live bodies from T105–T120 and built flagged copies of FINALIZED, ATTESTED, HELD, and SEEN.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | Reader rejects absent, string "true", null, and numeric 1 flags; whole read fails. |
| AC2 | 4 | Flagged FINALIZED, ATTESTED, HELD-after-FINALIZED, and SEEN show the warning first in the entry. |
| AC3 | 7 | Unflagged CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED, and HELD show no warning; status asserted first. |
| AC4 | 1 | Warning is the frozen copy exactly; entry contains no body address values and no fraud/scam/attack words. |
| AC5 | 2 | Two payments: only the flagged entry warns; an unflagged look-alike sender warns nowhere. |
| AC6 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **11 / 11 killable regressions killed** (canary scored apart).
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T121-1 | Canary: warning never shown | Killed |
| TR-T121-2 | Warning always shown | Killed |
| TR-T121-3 | Flag inverted | Killed |
| TR-T121-4 | Warning after the fields | Killed |
| TR-T121-5 | Warning twice | Killed |
| TR-T121-6 | Warning as a field, not a line | Killed |
| TR-T121-7 | Flag not checked at all | Killed |
| TR-T121-8 | Missing flag accepted | Killed |
| TR-T121-9 | Any truthy flag accepted | Killed |
| TR-T121-10 | Every payment takes the first payment's flag | Killed |
| TR-T121-11 | Copy claims fraud | Killed |
| TR-T121-12 | Copy drifts from frozen words | Killed |

## 5 · Notable implementation strengths

### 5.1 Flag-only decision

The warning is rendered solely from `addressPoisoningFlag`. The look-alike sender test proves the SPA does not compare addresses itself.

### 5.2 Warning read first

The warning is placed before the `FieldList` inside `PaymentEntry`, so it is the first child of the entry when present.

### 5.3 Existing primitive reused

The warning uses the `Text` primitive, avoiding a new design-system primitive and its census cost.

### 5.4 Strict reader

`readPayments` rejects non-boolean flags, consistent with the other required payment fields.

### 5.5 Frozen copy pin

AC4 asserts the catalogue value equals the exact approved string. Any drift fails before the address/fraud scans run, making the verbatim assertion the primary guard.

### 5.6 Entry-scoped scans

AC4 and AC5 inspect individual payment entries, not the whole screen, so unrelated copy cannot false-positive.

### 5.7 Text nodes joined apart

The `words` helper walks text nodes and joins with spaces, applying the T120 lesson so fused text cannot hide addresses or forbidden words.

### 5.8 No earlier pins loosened

The whole suite is green without weakening any existing label or field pin. Discrepancy tests inherited kills because the warning appears in their rendered output.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T121 correctly implements R55: a server-flagged payment shows a warning at the top of its entry, with no address naming and no fraud claim, while unflagged payments and look-alike senders do not warn. The reader is strict, the warning placement is correct, and the test suite is green. The independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **All invoice suites** | 201 / 201 |
| **Whole suite** | 3789 / 3789 |
| **Harness (independent run)** | 11 / 11 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
