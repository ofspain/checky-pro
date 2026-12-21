<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T131 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T131 — Base-unit scaling (`tasks.md:241`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: closing the two measured scaling holes without changing production code

T131 is a tests-only task (OQ-T131-1). Repository understanding measured that Detail Amount and Receipt Amount could be hard-coded to 6 decimals without any existing test failing. The new suite must close those holes, pin that every display scales by its own token decimals, and exercise the scaler directly. The challenge is to do this by adding only one test file, reusing captured live bodies, and not duplicating T99's conversion scan or T132's upcoming work.

---

## 2 · Findings

### 2.1 · OQ-T131-1 must be locked to option (a): tests only

**Issue:** The displays already scale correctly. Option (b) would change formatting, which no requirement asks for and would conflict with T98's frozen display form.

**Severity:** High — scope decision.

**Evidence:**
- OQ-T131-1: options (a) tests-only, (b) also change display. (a) proposed.
- `InvoicesScreen.tsx:224`, `InvoiceDetailScreen.tsx:224/229/232`, `ReceiptScreen.tsx:124` already call `scaleBaseUnits(amount, tokenDecimals)`.
- `amount.ts:10-17`: `scaleBaseUnits` already uses string shifting.

**Recommended brief amendment:**
> Lock option (a). Create only `frontend/src/features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`. Do not modify any production file or existing suite.

---

### 2.2 · AC1 must cover every amount display at 0, 2, 6, 8, 18 and 255 decimals

**Issue:** The two measured holes are Detail Amount and Receipt Amount. The suite must also cover the list, Detail Paid, and Detail Short by / Over by so a regression on any display is caught. Decimals should include contract extremes (0 and 255) and common values (2, 6, 8, 18).

**Severity:** High — the task's core coverage.

**Evidence:**
- AC1: "Each display scales by its own token's decimals: the list, the detail's Amount, Paid and difference, and the receipt's Amount, each at 0, 2, 8, 18 and 255 decimals as well as 6."
- 00 §3 measured: Detail Amount and Receipt Amount fixed to 6 decimals were **not caught** by the existing 595 cases. Detail Paid and Short by / Over by **were** caught.
- Constraint: "Expected values are literals, never the scaler's own output."

**Recommended brief amendment:**
> For each display, write a parameterized test over decimals `[0, 2, 6, 8, 18, 255]` with a fixed base-unit amount. Expected displayed strings are literals written in the test, not computed by `scaleBaseUnits`.
>
> Displays to cover:
> - **List Amount** (`InvoicesScreen`): one row per decimals value, assert the list's amount column.
> - **Detail Amount** (`InvoiceDetailScreen`): render the detail with an invoice at each decimals; assert the Amount field.
> - **Detail Paid / Short by** (`InvoiceDetailScreen`): render an UNDERPAID invoice with one payment at each decimals; assert Paid and Short by use the invoice's decimals.
> - **Receipt Amount** (`ReceiptScreen`): render the receipt at each decimals; assert the Amount field is scaled while the base-unit label stays raw.
>
> Reuse the live bodies from T100 (`underpaymentDiscrepancyShown.test.tsx`), T101 (`overpaymentDiscrepancyShown.test.tsx`) and T114 (`receiptShowsVerifiableFieldsAtAttested.test.tsx`), changing only `amount`, `tokenDecimals`, and the expected strings.

---

### 2.3 · AC2 must pin that the receipt's base units stay unscaled

**Issue:** The receipt deliberately shows the signed base-unit digits beside the scaled amount (T114). T131 must ensure this is preserved across decimals.

**Severity:** Medium — regression detection.

**Evidence:**
- AC2: "The receipt's base units stay the signed digits, beside the scaled amount, at any decimals."
- `ReceiptScreen.tsx:125`: `{receipt.amount}` is rendered under `receipt.amountBaseUnitsLabel`.

**Recommended brief amendment:**
> In the receipt AC1 tests, also assert the `Amount in base units` field equals the raw `amount` string, unchanged, at every decimals value.

---

### 2.4 · AC3 must exercise the scaler directly at its edges

**Issue:** Calling `scaleBaseUnits` and `toBaseUnits` directly proves the scalar functions are exact and inverse, independent of any screen.

**Severity:** High — unit-level correctness.

**Evidence:**
- AC3: "The scaler itself, called directly: shifting is exact at the edges (fewer digits than decimals, as many, one more; leading zeros; all zeros; `2^256 - 1`), and `toBaseUnits` gives back what `scaleBaseUnits` showed."
- `amount.ts:10-46`: `scaleBaseUnits` and `toBaseUnits` are exported and testable.

**Recommended brief amendment:**
> Add direct-call tests:
> - `scaleBaseUnits` cases:
>   - fewer digits than decimals: `'1'` at 6 → `'0.000001'`
>   - as many digits as decimals: `'1000000'` at 6 → `'1'`
>   - one more digit than decimals: `'10000000'` at 6 → `'10'`
>   - leading zeros: `'007500000'` at 6 → `'7.5'`
>   - all zeros: `'0'` at 6 → `'0'`, `'0'` at 0 → `'0'`
>   - max uint256 at 18 decimals → literal string
> - `toBaseUnits` / `scaleBaseUnits` round-trip: for each decimal string above, `scaleBaseUnits(toBaseUnits(decimal, decimals), decimals)` equals the original decimal.
>
> Expected values must be string literals.

---

### 2.5 · AC4's scan is worth keeping, but narrow and explicit

**Issue:** AC4 asks to scan production code and verify each amount is rendered through `scaleBaseUnits` (except the receipt's labelled base units). T99 already maintains a module list for amount-related code, and T132 will scan for numeric conversions. A redundant scan adds upkeep.

**Severity:** Medium — design trade-off.

**Evidence:**
- AC4: "Every display goes through the one scaler: a scan of production code finds each amount rendered through `scaleBaseUnits`, but for the receipt's labelled base units."
- Phase 2 question: "Is AC4's scan worth its upkeep, given T99's module list already forces a new amount module to be declared?"
- T99's `AMOUNT_MODULES` list already enumerates production files that touch amounts.

**Recommended brief amendment:**
> Keep AC4, but make it a **display-site inventory** rather than a broad source scan:
> - Maintain a list of known amount display sites: `InvoicesScreen.tsx`, `InvoiceDetailScreen.tsx` (Amount, Paid, Short by/Over by), `ReceiptScreen.tsx` (Amount).
> - For each site, assert by source-text check that the rendering expression is `scaleBaseUnits(..., ...tokenDecimals)` (or equivalent) and not a literal `'6'` or missing call.
> - Exclude the receipt's `amountBaseUnitsLabel` line intentionally.
>
> This scan is worth the upkeep because it fails when a new amount display is added without using the scaler, which is exactly the regression T131 is meant to prevent. The inventory is small and stable, so maintenance cost is low. Do not duplicate T99's conversion scan or T132's `Number` checks.

---

### 2.6 · The four mutants from 00 §3 must be in the harness, and the two surviving today are the evidence the task adds value

**Issue:** The harness needs to mutate each display to use a fixed 6 decimals and confirm the suite kills all four. Two are already caught by existing suites, two are not.

**Severity:** High — harness design.

**Evidence:**
- 00 §3 measured four displays: Detail Paid (caught), Detail Short by / Over by (caught), Detail Amount (not caught), Receipt Amount (not caught).
- Constraint: "Harness rows must include 00 §3's four mutants. The two that survive today are the evidence the task adds something."

**Recommended brief amendment:**
> Include four harness rows:
> 1. Detail Amount always scaled as if 6 decimals.
> 2. Detail Paid always scaled as if 6 decimals.
> 3. Detail Short by / Over by always scaled as if 6 decimals.
> 4. Receipt Amount always scaled as if 6 decimals.
>
> Rows 1 and 4 are expected to be killed only by T131. Rows 2 and 3 may also be killed by existing suites (T100/T101), which is fine — T131 provides a second line.

---

### 2.7 · Owner match and REACHED assertions are required

**Issue:** T128's owner check will fail the list if `merchantAccountUuid` does not match the token's `sub`. For detail/receipt, the token must be a merchant (or the route sends home). For list tests, owner must match.

**Severity:** High — test validity.

**Evidence:**
- Constraint: "The list's rows and T128's owner check: the token's `sub` must be the rows' owner."
- `InvoicesScreen.tsx:65`: owner check.

**Recommended brief amendment:**
> Use a single `MERCHANT` sub in the JWT and in every invoice/receipt `merchantAccountUuid`. For detail and receipt tests, use a MERCHANT token; for list tests, set every row's `merchantAccountUuid` to the token's `sub`.
>
> Every "absence" assertion must first assert the screen reached its loaded state (heading, request count, or row count).

---

### 2.8 · Do not repeat T99's single-amount matrix

**Issue:** T99 already exhaustively proves single amounts survive `Number` and parse correctly. T131 should cite T99, not rerun it.

**Severity:** Medium — avoiding duplication.

**Evidence:**
- Boundary note: "T132 owns 'no `Number` in the scaling path'. T131's AC1 uses amounts past 2^53, and repeats no scan of conversions."
- Constraint: "Expected values are literals, never the scaler's own output."

**Recommended brief amendment:**
> Use one representative large amount per decimals value (e.g., `'7041963852'`). Do not rerun the T99 value matrix. Add a comment citing T99 for digit-for-digit survival past `Number.MAX_SAFE_INTEGER`.

---

### 2.9 · Light audit and harness in two capped worktrees

**Issue:** Standard constraint.

**Severity:** Low — process.

**Evidence:**
- Constraint: "Two capped worktrees; a light audit first."

**Recommended brief amendment:**
> Run the new suite alone, then the whole suite, then the mutation harness in two worktrees with capped workers. The main checkout should never hold a mutant.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T131-1 | Is this task tests only? | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| AC1 decimals | Should 255 decimals be included? | Contract allows it; recommended to include, but owner can confirm. |

---

## 4 · Conclusion

T131 should be a single new test file that closes the two measured scaling holes (Detail Amount and Receipt Amount) and pins every amount display to use its own token decimals. The main design work is locking OQ-T131-1 to (a), reusing captured live bodies with changed amounts/decimals, including 255 decimals, adding direct scaler edge-case tests, and keeping a narrow display-site scan for AC4. The harness must include the four mutants from 00 §3, with the two surviving today becoming the proof that T131 adds value.

**Recommended verdict:** lock OQ-T131-1 to option (a), include 255 decimals in AC1, keep the narrow AC4 scan, and proceed. Findings 2.2–2.7 (AC1 coverage, AC2 base units, AC3 direct scaler, AC4 scan, harness mutants, owner match) are the priority. Findings 2.8–2.9 are mechanical and should be folded in.
