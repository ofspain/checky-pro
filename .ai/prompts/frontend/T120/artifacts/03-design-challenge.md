<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T120 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T120 — Confirmation count (`tasks.md:224`, `:182`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving the count is shown alone, with no invented threshold, and that the contract and catalogue agree

T120 is a **test-only task**. It must prove that the confirmation count rendered in T119 is never paired with a "required", "target", or "remaining" number, either in the UI, the catalogue, or the API contract. The challenge is designing scans that fail loudly if any threshold concept is introduced.

---

## 2 · Findings

### 2.1 · The field value must be exactly the count's digits

**Issue:** AC1 requires that for counting states on both Ethereum and Tron, the Confirmations field shows only the count, with no "of", "/", or second number. The test must inspect the rendered value for the `confirmationsLabel` field.

**Severity:** High — core correctness.

**Evidence:**
- AC1: "For each counting state, on Ethereum and on a built Tron payment, the Confirmations value is exactly the count's digits: no 'of', no '/', no second number."

**Recommended brief amendment:**
> For each of `WATCHING`, `SEEN`, `CONFIRMING`, render the invoice detail with a live Ethereum body and a built Tron body (same shape, `chain: 'TRON'`, a counting `state`, and a non-zero `confirmations`). Find the `dt` whose text is `en.invoice.confirmationsLabel` and assert its `dd` text equals `String(confirmations)` exactly. Assert it does not contain `'/'`, `' of '`, or any digit other than the count.

---

### 2.2 · Threshold words must not appear near the count in the entry

**Issue:** AC2 says the entry text must not name a threshold. A naive whole-page scan could false-positive on unrelated copy (e.g., "required" elsewhere). The scan should be scoped to the payment entry.

**Severity:** High — correctness.

**Evidence:**
- AC2: "Its text has no 'required', 'target', 'remaining', 'needed' or 'of N' near the count, and no number but the count and the dates."

**Recommended brief amendment:**
> Define a helper that returns the text of a single payment entry (the `li` inside the payments list). Assert the entry text does not match `/\b(required|target|remaining|needed)\b/i` or `/\bof\s+\d+/i`. Also assert that the only digit sequences in the entry are the count and any ISO timestamps; this can be done by removing known date substrings and checking the remaining digits equal the count.

---

### 2.3 · The catalogue must hold no threshold copy

**Issue:** AC3 requires scanning the catalogue for any string that names a required/target/remaining confirmation count. The constraint says comments are stripped in any catalogue scan.

**Severity:** Medium — scope guard.

**Evidence:**
- AC3: "No string names a required, target or remaining confirmation count."
- Constraint: "Comments are stripped in any scan that asserts what the catalogue says."

**Recommended brief amendment:**
> Read `src/i18n/catalogue.ts`, strip `//` and `/* */` comments, and assert the remaining text does not match `/\b(required|target|remaining|needed)\s*confirmations?\b/i` or `/\bconfirmations?\s*(required|target|remaining|needed)\b/i`. Also assert no catalogue key contains `requiredConfirmations`, `targetConfirmations`, or `remainingConfirmations`.

---

### 2.4 · The contract must offer no threshold property

**Issue:** AC4 reads `contracts/api/payments.yaml` and asserts `PaymentResponse` has `confirmations` and no required/target property. The constraint says the scan must find `confirmations` first so it cannot pass over an empty property set.

**Severity:** Medium — contract guard.

**Evidence:**
- AC4: "`PaymentResponse`'s properties include `confirmations` and nothing naming a required or target count."
- Constraint: "The contract case reads `contracts/api/payments.yaml` and finds `confirmations` first, so it cannot pass over an empty property set."

**Recommended brief amendment:**
> Read `contracts/api/payments.yaml` as text. Locate the `PaymentResponse` schema block. Assert the block contains a line matching `/^\s+confirmations:/` before any line matching `/\b(required|target|remaining|needed)\s*confirmations?\b/i`. Assert the block does not contain any property name matching `/\b(required|target|remaining|needed)Confirmations\b/i` or `/\bconfirmations(Required|Target|Remaining|Needed)\b/i`.

---

### 2.5 · REACHED: absence cases assert the count first

**Issue:** AC2's threshold-word absence could pass vacuously if the entry never rendered. The constraint says each absence case first asserts the count it is checking.

**Severity:** Medium — vacuity guard.

**Evidence:**
- Constraint: "REACHED: each absence case first asserts the count it is checking."

**Recommended brief amendment:**
> In every test that asserts no threshold wording, first assert that the Confirmations field is present and equals the expected count. Only then scan the entry for forbidden words.

---

### 2.6 · No production change expected

**Issue:** The brief explicitly says no production code is modified. A failing case means the existing T119 implementation or the contract/catalogue has introduced threshold copy.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Files NOT to Modify": production code.
- Brief "Scope": "In: the named suite, test only."

**Recommended brief amendment:**
> State: if the UI, catalogue, or contract scan fails, the cause is an introduced threshold concept, not a missing test assertion. The test suite should not be weakened.

---

### 2.7 · The Tron body must be labelled as built

**Issue:** The brief inputs include a built Tron body because Tron's policy tempts a "of 19" threshold. The test should not pretend this body is live.

**Severity:** Low — documentation.

**Evidence:**
- Brief "Inputs": "A built Tron body (`chain: 'TRON'`), labelled as built, because Tron's policy is the one that tempts a 'of 19'."

**Recommended brief amendment:**
> Include a comment in the test fixture naming it as built and explaining why Tron is the important case (Crypto-service R6/R7 per-chain finality policy).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None." |

---

## 4 · Conclusion

T120 is a small, test-only compliance task. The brief is clear if it scopes the entry text scan to the payment entry, strips comments from the catalogue scan, and reads `payments.yaml` to assert the absence of threshold properties. No production change is expected.

**Recommended verdict:** freeze the brief after adding findings 2.1 (field value), 2.2 (threshold-word scan scope), 2.3 (catalogue scan), and 2.4 (contract scan). Findings 2.5, 2.6, and 2.7 are lower priority but should be folded in if accepted.
