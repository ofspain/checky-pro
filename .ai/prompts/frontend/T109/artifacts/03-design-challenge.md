<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T109 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T109 — HELD never called pending (`tasks.md:207`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving the absence of "pending" across the whole screen and the catalogue

T109 is a **test-only task**. It does not add UI; it pins that a HELD invoice/payment screen contains no occurrence of the word "pending" anywhere (visible text, `aria-label`, `title`), and that the catalogue only uses "pending" in the FINALIZED status line. The challenge is making a negative assertion over the whole rendered document without becoming brittle to unrelated copy.

---

## 2 · Findings

### 2.1 · The live fixture from T108 must be duplicated verbatim

**Issue:** The brief says the input is "T108's live HELD invoice and HELD payment, verbatim." The test file will need these fixtures. It can either import them from T108 or duplicate them. Duplication with citation is safer for test isolation.

**Severity:** Low — test maintenance.

**Evidence:**
- Brief "Inputs": "T108's live HELD invoice and HELD payment, verbatim."
- Brief "Files to Create": `features/invoices/heldNeverLabelledPending.test.tsx`.

**Recommended brief amendment:**
> Define the fixture approach: duplicate the live HELD invoice and payment bodies in `heldNeverLabelledPending.test.tsx` with a comment citing T108 as the source and labelling them as captured from the local stack. Do not import from T108's test file to keep the named suite self-contained.

---

### 2.2 · AC1's "On hold appears exactly twice" is a precise claim

**Issue:** AC1 says "On hold" appears exactly twice: once as the invoice state and once as the payment status. This must be asserted over `document.body.textContent`. However, if the invoice state key and payment state key share the same English string, any duplication in the DOM would be counted. The test must account for the exact number of occurrences.

**Severity:** Medium — test precision.

**Evidence:**
- AC1: "'On hold' appears exactly twice, once as the invoice's state and once as the payment's status."
- T108's invoice fixture has `state: 'HELD'`.
- T108's payment fixture has `state: 'HELD'`.

**Recommended brief amendment:**
> Define the assertion: `document.body.textContent` contains the substring "On hold" exactly twice. This relies on `paymentState.held` and the invoice-state catalogue key for HELD both being "On hold". If the invoice-state wording changes, this assertion must be updated.

---

### 2.3 · The /pending/i scan must cover attributes, not just visible text

**Issue:** AC1 requires no /pending/i in `document.body.textContent`, AND no /pending/i in any `aria-label` or `title` attribute in the screen. A screen reader could announce "pending" from an attribute even if it is not visible.

**Severity:** Medium — accessibility/completeness.

**Evidence:**
- AC1: "`document.body.textContent` has no /pending/i; no `aria-label` or `title` attribute in the screen has it either."
- `agents.md:94-97`: every screen must be perceivable to screen readers.

**Recommended brief amendment:**
> Define the scan: iterate every element in the rendered container and assert no `aria-label`, `aria-description`, `title`, or similar accessible-name attribute matches /pending/i. Combine this with the `textContent` scan.

---

### 2.4 · AC2 requires a catalogue scan that may need maintenance

**Issue:** AC2 says the set of `invoice.*`, `invoices.*`, and `paymentState.*` keys whose value matches /pending/i is exactly `['paymentState.finalizedStatus']`. This is a strong invariant. If a future task adds another key containing "pending", this test will fail. That is the intended behaviour, but the brief should acknowledge the maintenance burden.

**Severity:** Low-Medium — test maintenance.

**Evidence:**
- AC2: "the set of `invoice.*`, `invoices.*` and `paymentState.*` keys whose value matches /pending/i is exactly `['paymentState.finalizedStatus']`."

**Recommended brief amendment:**
> State that AC2 is an allowlist: any new key in these groups containing /pending/i will fail the test, and that is intentional. The test should flatten the three catalogue groups and collect matching keys, then compare to the expected set.

---

### 2.5 · Avoiding duplication with 00 §1's cases

**Issue:** The brief says "Out: what 00 §1's five cases already assert, which are cited rather than restated." The test suite must not duplicate those cases. This means T109 should focus on the whole-screen /pending/i scan and catalogue scan, not on re-testing individual HELD rendering.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope": "Out: what 00 §1's five cases already assert, which are cited rather than restated."
- Brief "Constraints": "No restating 00 §1's cases."

**Recommended brief amendment:**
> Clarify that T109 does not assert "no step list", "no path", or "status On hold" as standalone tests; those are covered by 00 §1 / T105 / T108. T109 adds only the whole-screen /pending/i scan, attribute scan, and catalogue allowlist.

---

### 2.6 · No production change expected, but failure handling must be explicit

**Issue:** The brief says "No production change expected; a failing case's fix is in `InvoiceDetailScreen.tsx` or `catalogue.ts` only." This boundary should be explicit.

**Severity:** Low — process clarity.

**Evidence:**
- Brief "Scope": "**No production change** expected; a failing case's fix is in `InvoiceDetailScreen.tsx` or `catalogue.ts` only."

**Recommended brief amendment:**
> State: if any T109 case fails, the fix is limited to copy in `catalogue.ts` or rendering logic in `InvoiceDetailScreen.tsx`. Do not add new components or change `paymentState.ts` unless a design defect is found.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T109 is a small, test-only task that strengthens the HELD contract by proving the absence of "pending" everywhere. The brief is clear if it pins the fixture duplication, the exact "On hold" count, the attribute scan, and the catalogue allowlist. No production change is expected. Once the test structure is explicit, the brief can be frozen.

**Recommended verdict:** freeze the brief after clarifying findings 2.1 (fixture duplication), 2.2 ("On hold" count), 2.3 (attribute scan), and 2.4 (catalogue allowlist). Findings 2.5 and 2.6 are lower priority but should be folded in if accepted.
