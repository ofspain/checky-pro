<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T99 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T99 — Invoice amount is a decimal string (`tasks.md:194`, R31, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a test-only task whose scan rules may be too strict for future amount work

T99 is a test-only follow-up to T98. It must prove that the amount travels from wire to screen without ever becoming a JS number. The brief is largely sound, but the source-scan rule in AC2 forbids `BigInt`, which conflicts with `agents.md:70-72`'s allowance for "string or bigint shifting". The scan's reach definition and the spy filtering also need to be precise to avoid false positives or silent shrinkage.

---

## 2 · Findings

### 2.1 · AC2's source scan forbids `BigInt`, which conflicts with `agents.md:70-72`

**Issue:** `agents.md` LOCKED decision L7 says amounts are scaled "with string or bigint shifting". AC2's source scan, however, forbids `BigInt` (along with `Number`, `parseFloat`, `parseInt`, etc.). This means a future task that legitimately uses BigInt shifting — which `agents.md` explicitly permits — would fail T99's scan. The brief cannot simultaneously claim to follow `agents.md` and forbid BigInt.

**Severity:** High — direct conflict with a LOCKED decision.

**Evidence:**
- `agents.md:70-72`: "every display scales the base unit by the token's decimals with string or bigint shifting".
- AC2: source scan finds no `BigInt`.
- Brief constraints: scan strips comments; no arithmetic on amount identifier.

**Recommended brief amendment:**
> Change AC2 to allow `BigInt` when used for amount shifting, or remove `BigInt` from the forbidden list and instead forbid converting an amount string to `Number` or using `BigInt(amount)` where `amount` is a decimal string (since `BigInt('1500000')` is valid but `BigInt('1.5')` throws). A safer rule: forbid any numeric conversion of the amount (`Number(amount)`, `parseInt(amount)`, `parseFloat(amount)`, `BigInt(amount)` if amount may contain a point, unary `+amount`), but allow `BigInt` on already-split digit runs if the future design uses bigint shifting.

---

### 2.2 · The source scan's reach is not precisely defined

**Issue:** AC3 says the scan fails if a production module "names an amount" and is not on its list. The phrase "names an amount" is ambiguous. A module could contain the word "amount" in a comment, a variable name unrelated to invoice amounts, or a prop name. The scan needs a clear criterion for what counts as an amount module, or it will either miss future modules or false-positive on unrelated code.

**Severity:** Medium — precision gap that could cause future breakage.

**Evidence:**
- AC3: "it fails if a production module names an amount and is not on its list".
- OQ-T99-1: T99 is test-only; T100+ must add their modules.

**Recommended brief amendment:**
> Define "names an amount" as: a production module under `frontend/src/features/invoices/` (or the relevant feature directory) whose source text contains an identifier matching `/\bamount\b/i` or `/\b[A-Za-z]*Amount[A-Za-z]*\b/`. The scan should produce a list of candidate modules and assert it equals the expected allowlist. Tests that import the scanner should also assert the allowlist is exactly the set of modules found.

---

### 2.3 · The spy filter may miss indirect numeric conversions

**Issue:** AC2 spies on `Number`, `parseFloat`, `parseInt`, and `BigInt` and records calls whose argument is the received amount string or any of its digit runs. This catches direct conversions but may miss indirect conversions such as `Number(amount.slice(...))` or `parseInt(amount + '0')`. The brief says "arithmetic on an amount identifier" is forbidden, but a source scan is static and cannot catch runtime composition.

**Severity:** Low-Medium — coverage gap.

**Evidence:**
- AC2: spies see no amount during render; source scan finds no `Number(`, etc.
- OQ-T99-4: spies record calls whose argument is the received amount string or any of its digit runs.

**Recommended brief amendment:**
> Add test cases where the amount string is sliced, padded, or concatenated before a forbidden function is called, and assert the spy still catches it. For example, if a mutant did `Number(amount.slice(0, 3))`, the spy should record the substring. Alternatively, state explicitly that the source scan is the primary defense and the spies are a secondary check for direct conversions.

---

### 2.4 · The scan must not match string literals or comments even after stripping

**Issue:** The brief says the scan strips comments before matching, but it does not say it strips string literals. A string literal like `"Number(amount)"` or a test fixture containing `"parseFloat"` could false-positive the scan if the matcher is too broad.

**Severity:** Low — false-positive risk.

**Evidence:**
- Brief constraint: "The scan strips comments before matching".
- AC2: source scan finds no `Number(`, `parseFloat`, `parseInt`, `BigInt`, `Math.`, `toFixed`, `toLocaleString`, `Intl.NumberFormat`, unary `+` or arithmetic.

**Recommended brief amendment:**
> Define the scan to ignore string literals and template literal contents, not just comments. The matcher should look for actual syntax tokens (function calls, unary operators, property access) rather than simple substring matches.

---

### 2.5 · "2^53 + 1 and its neighbours" is underspecified

**Issue:** AC1 mentions "2^53 + 1 and its neighbours" without defining which neighbours. Is it 2^53 - 1, 2^53, 2^53 + 1, 2^53 + 2? The test should pin the boundary where `Number` precision is lost.

**Severity:** Low — precision gap.

**Evidence:**
- AC1: "Amounts no `Number` can hold survive digit for digit: 2^53 + 1 and its neighbours, 30 and 78 digits".

**Recommended brief amendment:**
> Specify the neighbours as `Number.MAX_SAFE_INTEGER` (2^53 - 1), `Number.MAX_SAFE_INTEGER + 1` (2^53), and `Number.MAX_SAFE_INTEGER + 2` (2^53 + 1), and assert each renders correctly.

---

### 2.6 · "30 and 78 digits" lacks rationale and may be hard to maintain

**Issue:** AC1 mentions 30 and 78 digit amounts. While large numbers are good, 78 digits is arbitrary and may not correspond to any real token decimal limit. The test should justify the number or use a reasonable upper bound.

**Severity:** Low — maintenance/noise risk.

**Evidence:**
- AC1: "30 and 78 digits".
- `payments.yaml`: `amount` is a decimal string with no maxLength.

**Recommended brief amendment:**
> Either explain that 78 digits is chosen because it exceeds any reasonable token supply and exercises the string scaler, or replace it with a documented bound. Add a comment in the test explaining why the number was chosen.

---

### 2.7 · JSON-number-on-wire test needs to assert no digits leak

**Issue:** AC4 says a JSON-number amount fails the read and shows no digits. The test should verify not just that the read fails, but that no partial digits from the JSON number appear on screen. For example, if the server sends `1500000` (JSON number), the screen must not show `1500000` in any form.

**Severity:** Low — safety.

**Evidence:**
- AC4: "A number on the wire is never shown: a JSON-number amount, however it would have rounded, fails the read and shows no digits of it".

**Recommended brief amendment:**
> Add an explicit assertion that the rendered text does not contain any digit sequence from the JSON-number amount when it is rejected.

---

### 2.8 · The test suite depends on T98 implementation details

**Issue:** T99 is test-only, but its end-to-end tests render `InvoicesScreen` and rely on `readInvoices` rejecting invalid shapes. If T98's validation changes (e.g., to accept JSON-number amounts), T99 would need to change too. This coupling is acceptable but should be noted.

**Severity:** Low — dependency clarity.

**Evidence:**
- Brief: "Files to Modify: None expected"; T98 built the path.
- AC4: JSON-number amount fails the read.

**Recommended brief amendment:**
> Note in the brief that T99's AC4 assumes T98's `readInvoices` continues to reject non-string amounts. If that validation is relaxed, T99 must add its own refusal test or update the expectation.

---

### 2.9 · OQ-T99-3 locale grouping has a hidden assumption

**Issue:** OQ-T99-3 says no locale grouping is out of scope because the catalogue is English-only. However, if a later task adds grouping via `Intl.NumberFormat` with a string argument, it would not violate the "no Number" rule but might violate the source scan if `Intl.NumberFormat` is not already forbidden. AC2 forbids `Intl.NumberFormat`, so any future grouping task would need to change T99's scan.

**Severity:** Low — future-compatibility.

**Evidence:**
- AC2 forbids `Intl.NumberFormat`.
- OQ-T99-3 says locale grouping out of scope but suggests `Intl.NumberFormat` later.

**Recommended brief amendment:**
> State explicitly that `Intl.NumberFormat` is forbidden today but may be allowed later through a deliberate brief amendment. Alternatively, remove `Intl.NumberFormat` from the forbidden list now if the only concern is numeric conversion, since `Intl.NumberFormat` can format strings without converting them to numbers (depending on usage).

---

### 2.10 · Unary `+` detection needs care

**Issue:** AC2 forbids unary `+` on an amount identifier. Detecting unary `+` by substring is error-prone because `+` appears in many contexts (binary addition, string concatenation in TypeScript, numeric literals). The scan must distinguish `+amount` from `amount + '0'`.

**Severity:** Low — false-positive risk.

**Evidence:**
- AC2: source scan finds no "arithmetic on an amount identifier" and no unary `+`.

**Recommended brief amendment:**
> Define the forbidden unary `+` pattern precisely: a `+` token immediately preceding an amount identifier with no intervening operand. The scan should parse tokens rather than search for `+` characters.

---

### 2.11 · The scan should also cover `amount.ts` imports/exports

**Issue:** The scan's module list today is the screen and the scaler. If `amount.ts` imports a utility that does numeric conversion, the source scan of `amount.ts` alone might miss it. The scan should follow imports within the feature or explicitly include all modules in the amount path.

**Severity:** Low — coverage gap.

**Evidence:**
- AC2: scan of every production module that names `amount` (today: the screen and the scaler).
- AC3: scan fails if a module names an amount and is not on the list.

**Recommended brief amendment:**
> State that the scan covers all modules under `frontend/src/features/invoices/` that reference an amount identifier, not just the top-level screen and scaler. The allowlist mechanism in AC3 will catch new modules as they are added.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T99-1 | T99 is test-only | Acceptable if production scan finds no defect. |
| OQ-T99-2 | "As received" means scaled, not unscaled | Acceptable and aligned with agents.md. |
| OQ-T99-3 | No locale grouping | Acceptable, but `Intl.NumberFormat` ban may conflict with future grouping. |
| OQ-T99-4 | Spy scoping and filtering | Acceptable if precisely defined. |

---

## 4 · Conclusion

T99's brief is a sensible test-only follow-up to T98, but AC2's blanket ban on `BigInt` conflicts with `agents.md:70-72` and must be resolved before freezing. The scan's reach, spy filtering, and token-level matching also need sharper definitions to avoid false positives and silent shrinkage. Once those are clarified, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until finding 2.1 (BigInt conflict with L7) is resolved and findings 2.2–2.4 (scan precision) are clarified. Findings 2.5–2.11 are lower priority but should be folded in if accepted.
