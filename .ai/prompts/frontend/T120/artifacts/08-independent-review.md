<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T120 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T120 — Confirmation count (`tasks.md:224`, `:182`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/confirmationCountShownAgainstRequired.test.tsx` | **11 / 11 passed** |
| `vitest run` (all invoice suites) | **182 / 182 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3770 / 3770 passed**, 102 files |
| `python3 -I .ai/prompts/frontend/T120/artifacts/07-mutation-harness.py` | **9 / 9 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3770 / 3770**, up by 11 tests from the T119 baseline of 3759, matching the new T120 suite.

## 2 · What the implementation does

T120 is a **test-only task**. No production code was added or changed. The new suite `confirmationCountShownAgainstRequired.test.tsx` verifies that the confirmation count added by T119 is never shown with a required, target, or remaining threshold.

### New test file

`features/invoices/confirmationCountShownAgainstRequired.test.tsx`:

- **11 vitest tests** across **5 ACs**.
- Uses verbatim live bodies from T119 and a built Tron body.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | Count alone for WATCHING-after-reorg, SEEN, CONFIRMING on Ethereum, and SEEN on built Tron. |
| AC2 | 4 | Entry text has no threshold words, no `of N`, no `N/M`, and the only number is the count. |
| AC3 | 1 | Catalogue stripped of comments and scanned for threshold copy and keys; pagination templates are excluded because they are not about confirmations. |
| AC4 | 1 | `contracts/api/payments.yaml` `PaymentResponse` scanned for confirmation keys; asserts exactly `confirmations` and `confirmedAt`. |
| AC5 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **9 / 9 killable regressions killed** (canary scored apart).
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T120-1 | Canary: no count anywhere | Killed |
| TR-T120-2 | Count "of 64" | Killed |
| TR-T120-3 | Count "N/64" | Killed |
| TR-T120-4 | Tron count gets "of 19" | Killed |
| TR-T120-5 | Second number beside count | Killed |
| TR-T120-6 | Label names a requirement | Killed |
| TR-T120-7 | Threshold key added | Killed |
| TR-T120-8 | Progress template added | Killed |
| TR-T120-9 | Contract gains a threshold | Killed |
| TR-T120-10 | Contract renames the count | Killed |

## 5 · Notable implementation strengths

### 5.1 Count-alone assertion

AC1 asserts the Confirmations field value equals `String(payment.confirmations)` exactly, with no extra formatting.

### 5.2 Text-node scan avoids `textContent` boundary bug

AC2 joins text nodes with spaces after removing `<time>` elements, rather than using `textContent`. This prevents "Confirmations2" from hiding "required1", a defect the Phase 7 self-review found and fixed.

### 5.3 Threshold regex is scoped to the entry

The scan looks only at the payment entry, not the whole page, so unrelated "Page 1 of 3" pagination copy does not false-positive.

### 5.4 Catalogue scan strips comments

AC3 removes `/* */` and `//` comments before checking for threshold words or keys, satisfying the constraint.

### 5.5 Contract scan checks schema block

AC4 locates the `PaymentResponse` block in `payments.yaml`, lists its properties, and asserts only `confirmations` and `confirmedAt` contain "confirm". It will fail if the contract ever adds `requiredConfirmations` or similar.

### 5.6 Tron body labelled as built

The Tron fixture includes a comment explaining that Tron's per-chain policy (~19 confirmations) is the tempting case for an "of 19" UI.

### 5.7 REACHED guards

AC2 asserts the count is visible before scanning for forbidden threshold words, preventing blank-screen passes.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T120's test suite correctly enforces R39: the confirmation count is shown alone, with no required/target/remaining threshold in the UI, catalogue, or contract. The Phase 7 fix for the `textContent` boundary bug is reflected in the final code. The independent harness killed every regression, and the whole suite is green at **3770 / 3770**.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **All invoice suites** | 182 / 182 |
| **Whole suite** | 3770 / 3770 |
| **Harness (independent run)** | 9 / 9 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
