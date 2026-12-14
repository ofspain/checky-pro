<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T99 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T99 — Invoice amount is a decimal string (`tasks.md:194`, R31, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceAmountRenderedAsDecimalStringOnly.test.tsx` | **26 / 26 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3360 / 3360 passed**, 83 files |

The whole-suite count remains **3360 / 3360**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `invoiceAmountRenderedAsDecimalStringOnly.test.tsx`:

- **26 vitest tests** across **5 ACs**.
- **12 mutation-harness rows**: 1 canary, 10 killable, 1 predicted equivalent/legal survivor.
- Phase 8 harness result: **10 / 10 killable killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | End-to-end: Amount text derived from received string; large numbers exact | 7 | Strong. Tests 2^53±1, 2^53, 30-digit, 78-digit amounts, and `"300000"`/6 → `"0.3"`. Asserts exact rendered text. |
| AC2 | No numeric conversion on the path; source scan | 10 | Strong. Runtime spies on `Number`/`parseFloat`/`parseInt`/`BigInt`; source scan forbids forbidden functions/operators; BigInt allowed per `agents.md`; sentinel checks prove selectors match. |
| AC3 | Scan reach cannot shrink | 2 | Strong. Discovered module list equals expected allowlist; new modules must be added. |
| AC4 | JSON-number amount never shown | 3 | Strong. Whole and fractional JSON numbers fail the read; asserts no digits leak to screen. |
| AC5 | `tasks.md` record; scan reach; spy scope | 4 | Strong. Task recorded; source-scan reach pinned; spies installed/restored per render. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The spy cases pass because the spies are inert | SENTINEL makes a converted slice and a `Number.parseInt` call and asserts both recorded; row 8 (neutral `Number(amount)`) killed by all three spy cases. |
| The spy cases pass because the render never reached the amount | Each asserts one amount rendered before asserting no calls. |
| Wrapping `Number` breaks the code it watches | Sentinel asserts `Number.isInteger` still works and `Number` restored; reader's `Number.isInteger(tokenDecimals)` ran under wrap. |
| The scan passes because it reads nothing | Asserts each scanned file names `amount` first; rows 2-6, 8, 11 and 12 kill it. |
| The reach case passes on an empty walk | Equals a three-file list; row 10 (fourth module) kills it. |
| A negative rule passes on everything | SENTINEL flags each of five shapes, is silent on comment/string, six legal shapes pass; `${…}` arithmetic still seen. |
| The JSON-number cases pass because no digits were ever present | Each first asserts raw body holds unquoted literal, then could-not-load line shown. |
| The `0.3` case measures nothing a float mutant can fail | Documented in Phase 7; kept as stated example. |

## 5 · Quality observations

### Strengths

1. **Sentinel design is robust.** Every negative assertion has a positive counterpart that proves the spy/scan can actually detect the forbidden operation. This prevents inert-spy and over-broad-scan vacuity.
2. **Spies are scoped and restored per render.** The test framework's and React's own use of `Number` do not pollute the assertions.
3. **Source scan distinguishes code from comments/strings.** The scan strips comments and string literals, and the sentinel verifies it still catches forbidden patterns in actual code.
4. **BigInt conflict with `agents.md` was resolved.** T98's scan was updated during Phase 7 to allow BigInt for amount shifting, aligning with the LOCKED rule.
5. **Large-number coverage is extensive.** The suite tests the exact boundary where `Number` loses precision and far larger numbers.
6. **JSON-number rejection checks for leakage.** Not only does the read fail, but the suite asserts no digit run from the JSON number appears on screen.
7. **Scan reach is enforced.** Future amount modules must add themselves to the allowlist, preventing silent shrinkage.

### Minor notes (no action required)

1. The `0.3` case is documented as not killable by float mutants because every float form of `300000`/6 yields `0.3` exactly. It remains as a stated example rather than a mutation-killing case.
2. The single equivalent/legal survivor (TR-T99-9) is correctly classified: BigInt leading-zero stripping is allowed by `agents.md`.
3. The suite is test-only and correctly makes no production changes.

## 6 · Conclusion

T99's test suite is precise, vacuity-free, and green. It proves the amount stays a string end-to-end, guards against numeric conversion, and enforces scan reach. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivor is a genuine legal equivalent; and the whole suite remains at **3360 / 3360**.

**Recommended verdict: approve the tests for T99.**

---

| | |
|---|---|
| **Named suite** | 26 / 26 |
| **Whole suite** | 3360 / 3360 |
| **Harness** | 10 / 10 killable killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
