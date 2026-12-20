<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T113 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T113 — Finalized copy (`tasks.md:214`, R33) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/finalizedShowsReceiptPendingCopy.test.tsx` | **4 / 4 passed** |
| `vitest run` (all invoice suites) | **94 / 94 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3682 / 3682 passed**, 97 files |
| `python3 -I .ai/prompts/frontend/T113/artifacts/07-mutation-harness.py` | **4 / 4 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3682 / 3682**, up by 4 tests from the T112 baseline of 3678, matching the new T113 suite.

## 2 · What the implementation does

T113 is a **test-only task**. No production code was added or changed. The implementation from T105 already renders FINALIZED with `paymentState.finalizedStatus`. The new suite `finalizedShowsReceiptPendingCopy.test.tsx` adds a spec-to-render chain:

- **AC1:** Reads `spec/frontend/requirements.md` and `spec/frontend/agents.md` at test time.
- Extracts R33's bullet and `agents.md:75`'s FINALIZED sentence.
- Uses a scoped regex for each, then extracts the one double-quoted phrase containing "receipt" from each.
- Asserts the two phrases are equal and contain "receipt pending".
- Asserts `en.paymentState.finalizedStatus` equals the phrase in sentence case.
- **AC2:** Renders the live T105 FINALIZED body and asserts the entry has exactly one "Status" field reading the spec-derived phrase in sentence case.
- **AC3:** Checks the `tasks.md` record.

## 3 · Test manifest

The named suite contains **4 vitest tests** across **3 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | Extracts phrase from R33 and `agents.md`, asserts equality and "receipt pending"; asserts catalogue matches sentence case. |
| AC2 | 1 | Live FINALIZED body renders exactly one Status field with the spec-derived phrase. |
| AC3 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **4 / 4 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T113-1 | Canary: no payments section | Killed |
| TR-T113-2 | The words drift from the spec | Killed |
| TR-T113-3 | The words lose their sentence case | Killed |
| TR-T113-4 | FINALIZED renders the bare step name | Killed |
| TR-T113-5 | A FINALIZED entry has a second Status field | Killed |

## 5 · Notable implementation strengths

### 5.1 Spec-driven extraction

The test reads the actual spec files and extracts the phrase, so the catalogue cannot drift from the spec without failing a case.

### 5.2 Loud failure on extraction ambiguity

The `only()` helper asserts exactly one match; zero or multiple matches fail the case explicitly rather than asserting over an empty or ambiguous set.

### 5.3 Scoped regex prevents mis-pairing quotes

The implementation isolates R33's bullet and `agents.md`'s FINALIZED sentence before extracting the quoted phrase, avoiding whole-file quote mis-pairing.

### 5.4 Render tied to extracted phrase

The UI assertion uses the dynamically extracted phrase (sentence-cased), not a hardcoded string, so the test fails if either the spec or the render changes.

### 5.5 Exactly one Status field

AC2 asserts the entry has precisely one Status field, guarding against future additions.

### 5.6 No production change

No production files were modified; the suite verifies existing behaviour against the spec source of truth.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T113's implementation correctly pins FINALIZED's copy to the spec prose. The whole suite is green at 3682 / 3682, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 4 / 4 |
| **All invoice suites** | 94 / 94 |
| **Whole suite** | 3682 / 3682 |
| **Harness (independent run)** | 4 / 4 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
