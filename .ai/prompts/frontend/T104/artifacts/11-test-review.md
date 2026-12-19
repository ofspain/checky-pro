<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T104 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T104 — Invoice create via client (`tasks.md:199`, R31, L6) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx` | **71 / 71 passed** |
| `vitest run src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` | **63 / 63 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3587 / 3587 passed**, 88 files |

The whole-suite count is **3587 / 3587**, up by 2 tests from the Phase 8 baseline of 3585. The T104 suite now contains **71 tests** (AC3 gained the frozen-copy case).

## 2 · Test suite summary

The named suite is `invoiceCreateSubmitsThroughGeneratedClient.test.tsx`:

- **71 vitest tests** across **7 ACs** (AC1-AC7).
- **55 mutation-harness rows**: 1 canary, 52 killable, 2 equivalent survivors.
- Phase 10 reports **52 / 52 killable killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | POST through generated client only | 5 | Strong. Source scan forbids `fetch`/`XMLHttpRequest`; asserts literal `POST /api/v1/invoices` through `createPaymentsApi`. |
| AC2 | Body matches contract | 24 | Strong. Chain enum; trimmed token/payTo; integer decimals 0-255; base-unit amount string; optional reference; no extra keys. |
| AC3 | Local checks before sending | 18 | Strong. Blank fields, invalid decimals, invalid amount (non-numeric, multiple points, too many fraction digits, zero, negative, exponent), reference > 140 chars; focus management. |
| AC4 | Response handling | 16 | Strong. 201 → detail navigation; 201 with bad id → list re-read; 400 marks named fields; 403/500/503/409/non-200 2xx/transport → not-created line with values kept; 401 → boundary; double-submit prevention. |
| AC5 | Reached from list; MERCHANT only | 2 | Strong. Form present on list; non-MERCHANT redirected. |
| AC6 | Live region / focus | 4 | Strong. Creating and not-created lines announced; focus moves to submit on submit; focus to first refused field. |
| AC7 | Copy from catalogue; no key leaks | 2 | Strong. Frozen-copy case pins catalogue wording; no key leaks during marks/not-created. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| A negative passes because the form never rendered | `arriveAtForm` asserts form and submit button first; row 54 (form only on failed list) kills 42 cases. |
| "Focus stayed" passes against mount focus | `submit()` focuses the button before clicking; AC6 asserts focus is ON the submit; row 32 kills it. |
| "No announcement" passes over a region holding a list line | Default list is loaded, region starts empty; AC6 asserts empty-list and failed-list lines exactly. |
| "No server word" passes because the 400 was never handled | Case asserts all six marks and not-created line first; rows 18 and 27 kill it. |
| The key-leak scan passes over an empty form | AC7 asserts six marks and not-created line showing before scanning; row 55 kills it. |
| The 401 absence is vacuous | Row 24 equivalent; case measures hand-off, which row 53 (no boundary) kills. |
| The copy cases read the catalogue, so a copy change passes | Frozen-copy case pins D5-D7 word for word; row 46 kills it. |
| The scan matches its own comments | Scan strips block and line comments first; row 52 kills it. |

## 5 · Quality observations

### Strengths

1. **Comprehensive body assertions.** AC2 tests every field shape, trim behaviour, decimals as number, amount as base-unit string, and omission of blank reference.
2. **Local validation is exhaustive.** AC3 covers blank fields, invalid decimals, and a wide range of invalid amount formats including exponent notation, multiple decimal points, and too many fraction digits.
3. **Response matrix is complete.** AC4 covers 201 success paths, 400 field mapping, and multiple non-400 failure modes while keeping typed values.
4. **No server text reaches the screen.** The frozen-copy case pins exact catalogue wording, and multiple rows verify no `title`, `detail`, or `message` from the server is rendered.
5. **Double-submit prevention is tested.** The suite asserts a second submit during an in-flight POST sends no request.
6. **Focus management is explicit.** AC6 tests focus on submit, focus on first refused field, and live-region announcements.
7. **Source scans are robust.** Comment stripping is verified by sentinel, preventing scan vacuity.

### Minor notes (no action required)

1. The two equivalent survivors (TR-T104-20 and TR-T104-24) are correctly classified.
2. Three specification rows (`"1"` at 18 decimals, `""` refused, `"٣"` refused) are not reached by any mutant, but they are recorded as required behaviour and are covered by the suite.
3. The suite grew by 2 tests after Phase 8 (the frozen-copy case), reflecting the test-generation review.

## 6 · Conclusion

T104's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivors are genuine equivalents; and the whole suite remains at **3587 / 3587**.

**Recommended verdict: approve the tests for T104.**

---

| | |
|---|---|
| **Named suite** | 71 / 71 |
| **T98 suite** | 63 / 63 |
| **Whole suite** | 3587 / 3587 |
| **Harness (Phase 10 reported)** | 52 / 52 killable killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
