<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T122 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T122 — Address-poisoning warning on receipt (`tasks.md:226`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/addressPoisoningWarningOnReceipt.test.tsx` | **13 / 13 passed** |
| `vitest run` (all invoice suites) | **214 / 214 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3802 / 3802 passed**, 104 files |
| `python3 -I .ai/prompts/frontend/T122/artifacts/07-mutation-harness.py` | **12 / 12 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3802 / 3802**, up by 13 tests from the T121 baseline of 3789, matching the new T122 suite.

## 2 · What the implementation does

T122 extends the receipt screen to show the same address-poisoning warning as T121, using the payment's flag.

### Production changes

- `features/invoices/ReceiptScreen.tsx`:
  - Extended `StatusRead` to carry `flagged: boolean` from the matched payment.
  - After the status line, conditionally renders a second `Text` line inside `StatusRegion` with `invoice.addressPoisoningWarning` when the flag is true.
  - When the payment read fails, only `receipt.statusFailed` is shown; no warning is claimed.

### Test changes from earlier tasks

None. The self-review notes that no earlier pin changed. T114/T115 tests use unflagged bodies, so their region and field assertions remain valid.

### New test file

`features/invoices/addressPoisoningWarningOnReceipt.test.tsx`:

- **13 vitest tests** across **8 ACs**.
- Uses the T114 live receipt and payment/invoice, plus built flagged copies and a built HELD payment.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | Flagged ATTESTED and HELD receipts show the warning after the status line. |
| AC2 | 1 | Unflagged live receipt shows only the status line. |
| AC3 | 1 | Warning is inside `StatusRegion`, not outside it. |
| AC4 | 3 | Payment-read failure (500, missing payment, non-boolean flag) shows only `receipt.statusFailed`. |
| AC5 | 2 | 16 signed fields unchanged; warning not a field; still only two requests. |
| AC6 | 2 | Two payments: only the receipt's own payment's flag triggers the warning. |
| AC7 | 1 | Warning is the T121 catalogue value; region names no address. |
| AC8 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **12 / 12 killable regressions killed** (canary scored apart).
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T122-1 | Canary: warning never shown | Killed |
| TR-T122-2 | Warning on every known status | Killed |
| TR-T122-3 | Flag inverted | Killed |
| TR-T122-4 | Warning before status line | Killed |
| TR-T122-5 | Warning outside live region | Killed |
| TR-T122-6 | Warning on failed status too | Killed |
| TR-T122-7 | Any payment's flag counts | Killed |
| TR-T122-8 | Warning as a signed row | Killed |
| TR-T122-9 | Different copy from payment's | Killed |
| TR-T122-10 | Reader stops checking flag | Killed |
| TR-T122-11 | Warning also as a signed row | Killed |
| TR-T122-12 | Payment read twice | Killed |
| TR-T122-13 | Region names the sender | Killed |

## 5 · Notable implementation strengths

### 5.1 Flag carried in status state

`StatusRead` now includes `flagged`, so the warning is tied to the same payment read that produced the status line.

### 5.2 Warning inside `StatusRegion`

The warning is rendered as a second `Text` line inside the live region, after the status line, so screen readers announce it.

### 5.3 Reuses T121 catalogue value

No new copy is added; the warning is `t('invoice.addressPoisoningWarning')`, ensuring the payment and receipt views stay consistent.

### 5.4 No extra request

The receipt still makes exactly two requests: the receipt and the invoice's payments list. No third request is needed.

### 5.5 Signed fields untouched

The warning is rendered in the status region, not the field list. AC5 asserts the 16 signed field rows remain exactly T114's.

### 5.6 Failure state unchanged

When the payment read fails, the screen shows only `receipt.statusFailed` and does not fabricate a warning or add new copy.

### 5.7 Own-payment matching

AC6 proves the warning uses the receipt's own payment's flag, not any flag in the invoice's payment list.

### 5.8 No address naming

AC7 scans the status region's text nodes and asserts the sender's address does not appear.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T122 correctly implements R55 on the receipt view. It reuses the T121 warning copy, places it inside the status region, and preserves the 16 signed fields and existing request pins. The test suite is green and the harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **All invoice suites** | 214 / 214 |
| **Whole suite** | 3802 / 3802 |
| **Harness (independent run)** | 12 / 12 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
