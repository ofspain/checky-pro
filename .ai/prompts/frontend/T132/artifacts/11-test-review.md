<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T132 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T132 — Scaling uses no Number (`tasks.md:242`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/amountScalingUsesNoNumberType.test.tsx` | **17 / 17 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **4019 / 4019 passed**, 114 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/amountScalingUsesNoNumberType.test.tsx`:

- **17 vitest tests** across **3 ACs**.
- **13 mutation-harness rows**: 1 canary, 12 regular (all own to T132).
- Phase 10 reports **13 / 13 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.
- The independent Phase 8 run also reported **13 / 13 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Every numeric operation on the scaling path is one written here | 5 | Very strong. Sentinel proves parser catches all shapes and ignores comments/strings; importer check asserts scanned files match `amount.ts` importers; per-file tests assert operations equal the annotated allowlist. |
| AC2 | Nothing converts an amount while the screens run | 11 | Very strong. Sentinel proves watch catches digit runs; detail underpaid/overpaid at 12- and 20-digit amounts; receipt at both amounts; create form at both amounts. |
| AC3 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| The scan parses nothing, or another file | Each file's case asserts no parse errors; rows 2–8, 10, 12–14 each fail their own file's case. |
| The allowlist is only what the parser found, copied | Each entry says what it works on; none is an amount. |
| The watch is blind to the path's amounts | Sentinel works; rows 2–4 and 12–14 fail it at 12 digits and at 20. |
| The watch passes because the screen failed | Each case asserts its amounts shown, or the created invoice's base units, before checking the watch. |
| The importer check matches nothing | Row 11 adds an importer and fails it. |

## 5 · Quality observations

### Strengths

1. **Name-agnostic AST scan.** Uses Vite's `parseSync` so renamed variables cannot hide numeric operations.
2. **Explicit, annotated allowlist.** Every allowed operation is listed with file, source text, and reason; new operations force a conscious review.
3. **Sentinel for the parser.** Proves the scan catches unary `+`, `* 1`, bitwise coercion, `Number`, `Math`, `parseInt`, `Intl`, etc., and ignores comments and strings.
4. **Dynamic importer check.** Asserts scanned files are exactly `amount.ts` and every production file importing `./amount`, killing the "new file uses the scaler" mutant.
5. **Runtime watch on unwatched screens.** Detail (underpaid and overpaid), receipt, and create form are watched for `Number`/`parseInt`/`parseFloat` calls.
6. **Long digit amounts.** Uses 12- and 20-digit amounts so the watch does not misfire on ids, dates, or small counters.
7. **Sentinel for the watch.** Proves the watch records calls holding six consecutive amount digits and only while installed.
8. **REACHED before watch assertion.** Each case asserts the screen rendered the expected amounts or created the invoice before asserting zero conversions.
9. **Closes the five Phase 0 gaps.** Rows 2–6 (detail/receipt/create-form renamed conversions, `toBaseUnits` unary plus, `baseUnitDifference` times one) are all killed by T132.
10. **Tests-only, no production risk.** Adds guards without changing code.
11. **Complements T131.** T131 checks that every display scales by its own decimals; T132 checks that no `Number` is used to do so.

### Minor notes

1. The two sentinels are controls; they are not expected to fail under regular rows.
2. A new numeric operation fails the test even when correct — this is the deliberate upkeep of AC1.
3. A numeric helper in a file that does not import `amount.ts` is still missed unless its name contains `amount` (T99's scan).
4. Binary `+` is intentionally not listed; on this path it joins strings, and any numeric coercion would require a listed operation first.
5. The live endpoint was not verified.

## 6 · Conclusion

T132's test suite is a strong, name-agnostic guard on the scaling path. The AST scan and runtime watch together catch the five measured numeric-conversion gaps and several additional mutants, while the importer check keeps the file inventory accurate. The mutation harness killed every regression in both the self-review and the independent Phase 8 run, and the whole suite remains at **4019 / 4019**.

**Recommended verdict: approve the tests for T132.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 4019 / 4019 |
| **Harness (Phase 10 reported / Phase 8 independent)** | 13 / 13 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
