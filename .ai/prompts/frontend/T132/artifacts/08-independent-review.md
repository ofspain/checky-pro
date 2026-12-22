<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T132 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T132 — Scaling uses no Number (`tasks.md:242`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/amountScalingUsesNoNumberType.test.tsx` | **17 / 17 passed** |
| `vitest run` (key invoice suites incl. T128–T131) | **319 / 319 passed** |
| `vitest run` (all suites) | **114 files, 4019 / 4019 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T132/artifacts/07-mutation-harness.py` | **13 / 13 regressions killed**, canary killed, no survivors, no broken, no disagreements |

## 2 · What the implementation does

T132 is a tests-only task (OQ-T132-1 a). It closes the five measured gaps from Phase 0 where numeric conversions on the scaling path escaped detection because they used renamed variables or happened on unwatched screens. The suite uses Vite's `parseSync` to scan the scaling-path files for any numeric operation and watches `Number`/`parseInt`/`parseFloat` while the detail, receipt, and create form run.

### Production changes

- **None.** The suite only reads existing production code.

### Test changes

- **`frontend/src/features/invoices/amountScalingUsesNoNumberType.test.tsx`** (new): 17 tests covering AC1–AC3.
- **No existing suites were modified.**

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Every numeric operation on the scaling path is listed and allowed | 5 | Very strong. Sentinel proves parser catches all shapes; importer check asserts scanned files match `amount.ts` importers; per-file tests assert operations equal the allowlist. |
| AC2 | Nothing converts an amount while the screens run | 11 | Very strong. Sentinel proves watch catches digit runs; detail underpaid/overpaid at 12- and 20-digit amounts; receipt at both amounts; create form at both amounts. |
| AC3 | `tasks.md` record | 1 | Structural check. |

**Total: 17 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **13 / 13 regular rows killed**, all own to T132.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Every amount through Number | TR-T132-1 | Killed |
| Detail converts paid amount, renamed | TR-T132-2, 14 | Killed |
| Receipt converts amount, renamed | TR-T132-3, 9, 12 | Killed |
| Form converts typed amount, renamed | TR-T132-4, 13 | Killed |
| `toBaseUnits` unary plus | TR-T132-5 | Killed |
| `baseUnitDifference` times one | TR-T132-6 | Killed |
| Detail compares amount as number | TR-T132-7 | Killed |
| Receipt loose equality with amount | TR-T132-8 | Killed |
| List converts amount, renamed | TR-T132-10 | Killed |
| New file imports scaler | TR-T132-11 | Killed |

### 4.3 Notable rows

- **TR-T132-2 through TR-T132-6** are the five Phase 0 mutants that survived every existing suite. All five are killed by T132: rows 2–4 by AC2's watch on detail/receipt/create screens, rows 5–6 by AC1's AST scan.
- **TR-T132-7 and TR-T132-8** (numeric comparison / loose equality on an amount) are also killed only by T132.
- **TR-T132-11** (a new file starts using the scaler) is killed by the importer check, which requires the allowlist to match the set of files that import `./amount`.
- **TR-T132-10** (list converts amount) is killed by T132 and also by existing list suites (T99/T130), providing a second line.

## 5 · What the suite adds

Per the self-review, eight rows are killed only by this suite:

| Row | Mutant |
|---|---|
| TR-T132-2 | detail converts paid amount, renamed |
| TR-T132-3 | receipt converts amount, renamed |
| TR-T132-4 | form converts typed amount, renamed |
| TR-T132-5 | `toBaseUnits` coerces with unary plus, renamed |
| TR-T132-6 | difference coerced by `* 1`, renamed |
| TR-T132-7 | detail compares amount as a number |
| TR-T132-8 | receipt tests amount loosely against zero |
| TR-T132-11 | another file starts using the scaler |

Rows 9–14 and row 1 are also caught by other suites, so T132 provides both new coverage and reinforcement.

## 6 · Notable implementation strengths

1. **Name-agnostic AST scan.** Uses Vite's `parseSync` to find every numeric operation regardless of variable names.
2. **Explicit allowlist.** Each allowed operation is annotated with file, source text, and reason, so new operations force a conscious decision.
3. **Sentinel for the scan.** Proves the parser catches unary `+`, `* 1`, bitwise coercion, `Number`, `Math`, `parseInt`, `Intl`, etc., and ignores comments/strings.
4. **Dynamic importer check.** Asserts that the scanned files are exactly `amount.ts` and every production file that imports `./amount`, so a new scaling-path file is automatically detected.
5. **Runtime watch on unwatched screens.** Detail (underpaid and overpaid), receipt, and create form are all watched for `Number`/`parseInt`/`parseFloat` calls.
6. **Long digit amounts.** Uses 12- and 20-digit amounts so the watch does not misfire on ids, dates, or small counters.
7. **Sentinel for the watch.** Proves the watch records calls holding six consecutive amount digits and only while installed.
8. **Tests-only, no production risk.** Adds guards without changing code.
9. **Complements T131.** T131 ensures every display scales by its own decimals; T132 ensures no numeric conversion is used to do so.
10. **No existing suite modified.** The suite stands alone.

## 7 · Notes and limitations

1. **A new numeric operation fails the test even when it is right.** This is the upkeep the frozen brief accepted; the failure names the expression and the developer decides whether it touches an amount.
2. **Still missed:** a numeric helper in a file that does not import `amount.ts`. T99's module list catches it only if its name contains `amount`.
3. **Binary `+` is not listed.** On this path it joins strings; turning an amount into a number requires a listed operation first.
4. The 20-digit watch cases catch only conversions whose results are dropped; a kept conversion changes what is shown, which T131 catches.
5. The live endpoint was not verified in this review.

## 8 · Conclusion

T132's test suite effectively closes the five measured numeric-conversion gaps and adds strong guards against future regressions. The AST scan is name-agnostic and explicit, the runtime watch covers the previously unwatched screens, and the importer check ensures the file inventory stays accurate. The independent mutation harness killed every regression, and the whole suite remains at **4019 / 4019**.

**Recommended verdict: accept the tests for T132.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 4019 / 4019 |
| **Harness (independent run)** | 13 / 13 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
