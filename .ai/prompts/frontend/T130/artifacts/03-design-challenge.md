<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T130 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T130 — History amounts are strings (`tasks.md:240`; R36, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: pinning "every amount in the history" without repeating T98/T99

T130 is a tests-only task (OQ-T130-1). The invoice list already scales each amount by its own token decimals through `scaleBaseUnits`. The new suite must prove that this holds for **every row** in a list, that no numeric conversion touches any row's digits, that one bad amount fails the whole list, and that the export file's amounts are left untouched. The challenge is to add these pins without duplicating the single-amount matrix from T98/T99 and without editing production code.

---

## 2 · Findings

### 2.1 · OQ-T130-1 must be locked to option (a): tests only

**Issue:** The behavior already exists. Option (b) would add grouping or fixed decimals, which no requirement asks for and would contradict T98's frozen display form.

**Severity:** High — scope decision.

**Evidence:**
- OQ-T130-1: options (a) tests-only, (b) also change display. (a) proposed.
- `InvoicesScreen.tsx:56-75`: `readInvoices` already reads `amount` as a digit string and `tokenDecimals` per row, then renders `scaleBaseUnits(amount, tokenDecimals)`.
- `amount.ts:10-17`: `scaleBaseUnits` uses only string operations.
- T98 and T99 already froze the single-amount display shape.

**Recommended brief amendment:**
> Lock option (a). Create only `frontend/src/features/invoices/historyAmountsAreDecimalStrings.test.tsx`. Do not modify any production file or existing suite.

---

### 2.2 · AC1 must target multiple rows with different decimals, not a single amount matrix

**Issue:** T99 already proves a lone amount survives `Number`, parses correctly at many decimals, and is shown digit-for-digit. T130 must prove the **list** does this for **every row**, each with its own decimals.

**Severity:** High — the task's unique value.

**Evidence:**
- AC1: "A list mixing tokens of 0, 6, 8, 18 and 255 decimals, in every state, shows each amount scaled by its own row's decimals."
- Constraint: "Cite, do not repeat: single-amount values are T98's and T99's."

**Recommended brief amendment:**
> In AC1, render a list of 5–6 rows that share the same raw digit string but use decimals 0, 6, 8, 18 and 255. Assert each displayed amount is different and matches `scaleBaseUnits(digits, decimals)`. Include rows in each of the six states (OPEN, PAID, UNDERPAID, OVERPAID, EXPIRED, HELD) so the state path does not bypass the amount path.
>
> Do not re-run the T99 single-amount matrix; cite it in a comment instead.

---

### 2.3 · AC2 should watch numeric conversions during a multi-row render, not re-scan source

**Issue:** T99 already statically scans production files for lossy conversions. T130 needs to catch a runtime conversion that only appears when multiple rows are rendered, or a regression that converts rows past the first.

**Severity:** High — regression detection.

**Evidence:**
- AC2: "Rendering that whole list makes no numeric conversion holding any row's digits."
- Constraint: harness row "a `Number` on rows past the first."
- `invoiceAmountRenderedAsDecimalStringOnly.test.tsx:154-200`: T99's `watchConversions` helper wraps `Number`, `parseInt`, and `parseFloat`.

**Recommended brief amendment:**
> Add a small local `watchConversions(digits)` helper (similar in spirit to T99's, but scoped to this suite) that wraps `Number`, `parseInt`, and `parseFloat` while the multi-row list renders. Assert no call receives a string containing three or more consecutive digits from any row's amount. Destroy the wraps in `afterEach`.
>
> Do not re-run the full static source scan; T99 owns that.

---

### 2.4 · AC3 must use raw JSON for wire-shape cases

**Issue:** `JSON.parse` converts unquoted numbers into JS numbers. The reader checks `typeof amount === 'string' && /^[0-9]+$/.test(amount)`. To test the wire shape, the mock response body must be a raw string containing `1e21`, `1.5`, `-1`, ` 1`, `1 `, `null`, or an empty string as the amount value.

**Severity:** High — correctness.

**Evidence:**
- AC3: "One bad amount fails the list, wherever it is: first, middle or last among good rows. For a number, a decimal, a sign, an exponent, a space, an empty or a missing amount."
- `InvoicesScreen.tsx:68`: reader rejects non-digit-string amounts.
- Constraint: "AC3 uses raw JSON where the wire shape matters (an unquoted number, `1e21`)."

**Recommended brief amendment:**
> Build the response body as a string literal for AC3, not with `JSON.stringify`. For each bad shape, place it in the first, middle, and last position of a three-row list. Before asserting no amount appears, assert the request was made (REACHED). Assert the list shows the failed state and none of the good row amounts are on the screen.
>
> Bad shapes to cover:
> - unquoted number: `"amount": 1500000`
> - decimal: `"amount": "1.5"`
> - sign: `"amount": "-1"`
> - exponent: `"amount": 1e21`
> - leading/trailing space: `"amount": " 1500000"`, `"amount": "1500000 "`
> - empty string: `"amount": ""`
> - missing field: omit `amount`.

---

### 2.5 · AC4 should catch the saved export file and assert digits are untouched

**Issue:** The export endpoint returns base-unit digit strings. T130 must prove the SPA does not scale or otherwise alter those strings when saving the file.

**Severity:** Medium — correctness.

**Evidence:**
- AC4: "The export's amounts are not touched: a CSV holding a 78-digit amount and one past 2^53 is saved with those digits."
- Constraint: "AC4 reuses T129's way of catching the saved file."
- `exportRequestScopedToMerchant.test.tsx:118-148`: T129 mocks `URL.createObjectURL`, `URL.revokeObjectURL`, and `HTMLAnchorElement.prototype.click` to capture the saved blob.

**Recommended brief amendment:**
> In AC4, mock the file-save mechanism exactly as T129 does. Render the invoices screen, fill the export form with valid UTC dates, and have `mockFetch` return a CSV body containing:
> - a 78-digit base-unit amount, and
> - an amount larger than `Number.MAX_SAFE_INTEGER`.
>
> Capture the saved blob and assert its text matches the server's bytes exactly, including the original digit strings. This pins that `ExportForm` saves `data as unknown as Blob` without parsing or scaling.
>
> If T129's `ExportForm` changes, this case must be re-checked, as the brief notes.

---

### 2.6 · Every fixture must use the token's `sub` as `merchantAccountUuid`

**Issue:** T128 added an owner check. If any test row's `merchantAccountUuid` does not match the token's `sub`, the whole list fails for the wrong reason.

**Severity:** High — test validity.

**Evidence:**
- `InvoicesScreen.tsx:65`: `if (merchantAccountUuid !== owner) return null;`
- Constraint: "Rows' owner must equal the token's `sub` (T128), or every case fails for that reason alone. REACHED lines must show the list was read."

**Recommended brief amendment:**
> Use the same `sub` value in the JWT and in every invoice's `merchantAccountUuid`. Add a helper `invoice(row, overrides)` that defaults `merchantAccountUuid` to the test's `sub`.

---

### 2.7 · REACHED assertions must come before absence assertions

**Issue:** A test that only asserts an amount is missing could pass because the list never rendered at all.

**Severity:** Medium — vacuity.

**Evidence:**
- Constraint: "REACHED lines must show the list was read."

**Recommended brief amendment:**
> In every case that asserts something is **not** shown, first assert the `GET /api/v1/invoices` request was made and the list state was reached (e.g., the list element or a row count is present). Only then assert the absence.

---

### 2.8 · The harness mutations are already killable by the proposed suite

**Issue:** The harness will mutate `amount.ts` / `readInvoices` in specific ways. The suite design must ensure those mutants are killed.

**Severity:** Medium — harness readiness.

**Evidence:**
- Constraint: "Rows: the first row's decimals used for all; only the first or last row's amount checked; a bad row skipped instead of failing; a `Number` on rows past the first."

**Recommended brief amendment:**
> Ensure the suite kills the listed mutants:
> - **First row's decimals used for all:** AC1's same-digits/different-decimals list will fail because later rows will show wrong amounts.
> - **Only first or last row's amount checked:** AC1 uses multiple rows and asserts every amount.
> - **Bad row skipped instead of failing:** AC3 asserts the whole list fails and no good-row amounts appear.
> - **`Number` on rows past the first:** AC2's conversion watch runs over the multi-row list and will catch a `Number(...)` call on any row's digits.

---

### 2.9 · Light audit first, then harness in two capped worktrees

**Issue:** Standard constraint.

**Severity:** Low — process.

**Evidence:**
- Constraint: "Two capped worktrees; a light audit first."

**Recommended brief amendment:**
> Run the new suite alone, then with the whole suite, then run the mutation harness in two worktrees with capped workers. The main checkout should never hold a mutant.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T130-1 | Is this task tests only? | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T130 should be a single new test file that pins the list-wide amount behavior: every row scaled by its own decimals, no numeric conversion on any row, one bad amount failing the whole list, and export amounts left untouched. The main design work is locking OQ-T130-1 to (a), using multi-row fixtures instead of repeating T99's single-amount matrix, and catching the export file via T129's mock pattern. All listed harness mutants are killable with the proposed tests.

**Recommended verdict:** lock OQ-T130-1 to option (a) and proceed. Findings 2.2–2.6 (multi-row AC1, conversion watch, raw JSON AC3, export file catch, owner match) are the priority. Findings 2.7–2.9 are mechanical and should be folded in.
