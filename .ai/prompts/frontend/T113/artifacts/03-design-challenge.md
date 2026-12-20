<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T113 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T113 — Finalized copy (`tasks.md:214`, R33) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: pinning FINALIZED's copy to the spec source of truth

T113 is a **test-only task**. It reads `requirements.md` and `agents.md` at test time, extracts R33's FINALIZED phrase, and asserts the catalogue and the rendered UI match it exactly. The challenge is making the extraction robust and the assertions fail loudly if the spec or catalogue drifts.

---

## 2 · Findings

### 2.1 · The extraction regex must be precise and fail loudly

**Issue:** AC1 requires extracting exactly one double-quoted phrase containing "receipt" from each spec file. The regex must not match other quoted strings (e.g., examples, unrelated requirements) and must fail if there are zero or multiple matches.

**Severity:** High — correctness of the source-of-truth link.

**Evidence:**
- AC1: "R33's line and `agents.md`'s FINALIZED sentence each yield exactly one double-quoted phrase containing 'receipt'."
- Constraint: "The extraction must fail loudly on no match or more than one match: probe the set, so the assertion is never over an empty set."

**Recommended brief amendment:**
> Define the extraction:
> - Read `spec/frontend/requirements.md` and `spec/frontend/agents.md` as UTF-8 text.
> - Find all double-quoted substrings containing the word "receipt" (case-insensitive): `/"([^"]*receipt[^"]*)"/gi`.
> - Assert the match array has length exactly 1 for each file.
> - Normalize the extracted phrase by trimming and lower-casing for comparison.
> - `paymentState.finalizedStatus` must equal the phrase with its first character upper-cased.

---

### 2.2 · The spec files' paths must be stable

**Issue:** The test reads spec files at runtime. If the file paths or names change, the test will fail with a file-not-found error. This is acceptable but should be explicit.

**Severity:** Low — maintenance.

**Evidence:**
- Brief "Inputs": "The spec files, read at test time."

**Recommended brief amendment:**
> State the expected paths: `spec/frontend/requirements.md` and `spec/frontend/agents.md`. A file move is a breaking change for this test and should be intentional.

---

### 2.3 · The render assertion needs the live FINALIZED body

**Issue:** AC2 requires the live T105 FINALIZED body's status text to match the extracted phrase exactly. The body must be duplicated in the test with citation.

**Severity:** Low-Medium — test completeness.

**Evidence:**
- Brief "Inputs": "The live T105 FINALIZED body, duplicated with its capture cited."
- AC2: "the live FINALIZED entry's status is exactly that string; the entry has exactly one status field."

**Recommended brief amendment:**
> Duplicate the FINALIZED body from T105's suite with a comment citing the capture. Render the detail screen and assert the payment status `textContent` equals the extracted phrase exactly. Assert the entry contains exactly one `dt` with label "Status".

---

### 2.4 · "Exactly one status field" prevents duplicate or extra fields

**Issue:** AC2 says the entry has exactly one status field. This guards against a future change that adds another status-like field.

**Severity:** Low — regression guard.

**Evidence:**
- AC2: "the entry has exactly one status field."

**Recommended brief amendment:**
> Define the assertion: within the payment entry, exactly one `dt` has text content equal to `en.invoice.paymentStateLabel`.

---

### 2.5 · No production change expected

**Issue:** The brief explicitly says no production change. A failing case means either the spec changed, the catalogue drifted, or production code started rendering FINALIZED differently. The test is a canary for copy drift.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope": "**No production change.**"
- Brief "Files NOT to Modify": "Everything else."

**Recommended brief amendment:**
> State: if the extraction or render case fails, the cause is either a spec/catalogue drift or an unintended production change to FINALIZED rendering. The test should not be weakened; the spec or catalogue should be updated intentionally.

---

### 2.6 · Do not restate 00 §1 cases

**Issue:** The brief says not to restate cases from 00 §1. T113 should focus on the spec-derived extraction and the exact render match.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope": "Out: the cases in 00 §1, cited and not restated."

**Recommended brief amendment:**
> Clarify that T113 does not test forward-path order, step marking, or other FINALIZED behaviour; those are covered by 00 §1 / T105. T113 adds only the spec-to-catalogue-to-render copy chain.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T113 is a small, test-only task that creates a strong link between the spec prose and the rendered UI. The brief is clear if it pins the extraction regex, the spec file paths, and the render assertions. No production change is expected. Once the test structure is explicit, the brief can be frozen.

**Recommended verdict:** freeze the brief after clarifying findings 2.1 (extraction regex) and 2.3 (live body duplication). Findings 2.2, 2.4, 2.5, and 2.6 are lower priority but should be folded in if accepted.
