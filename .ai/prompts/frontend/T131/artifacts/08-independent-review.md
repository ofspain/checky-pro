<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T131 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T131 — Base-unit scaling (`tasks.md:241`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx` | **36 / 36 passed** |
| `vitest run` (key invoice suites incl. T128–T130) | **319 / 319 passed** |
| `vitest run` (all suites) | **113 files, 4002 / 4002 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T131/artifacts/07-mutation-harness.py` | **15 / 15 regressions killed**, canary killed, no survivors, no broken, no disagreements |

## 2 · What the implementation does

T131 is a tests-only task (OQ-T131-1 a). It closes the two measured scaling holes from Phase 0 — Detail Amount and Receipt Amount could be fixed at 6 decimals without any existing test failing — and adds direct scaler edge-case tests plus a source scan that every rendered amount goes through `scaleBaseUnits`.

### Production changes

- **None.** The suite only reads existing production code.

### Test changes

- **`frontend/src/features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`** (new): 36 tests covering AC1–AC5.
- **No existing suites were modified.**

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Every display scales by its own token's decimals: list, detail (underpaid/overpaid Amount, Paid, Short by/Over by), receipt Amount | 19 | Very strong. List row per decimals; detail underpaid and overpaid each parameterized over 0, 2, 6, 8, 18, 255 decimals; receipt parameterized over the same six decimals. |
| AC2 | Receipt's signed base units stay unscaled | 6 | Strong. Covered inside each receipt AC1 case; asserts `amountBaseUnitsLabel` equals the raw `WHOLE` digit string. |
| AC3 | Scaler at its edges and round-trip | 14 | Strong. 9 edge cases (fewer/as many/one more digits, leading/embedded/trailing zeros, large uint256, 27 decimals) plus 5 zero-normalization cases; each edge also asserts `toBaseUnits(scaleBaseUnits(...))` round-trips. |
| AC4 | No amount rendered another way | 2 | Strong. Sentinel proves the regex scan finds raw amount renders; production scan asserts exactly six known expressions across four files. |
| AC5 | `tasks.md` record | 1 | Structural check. |

**Total: 36 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **15 / 15 regular rows killed**, all own to T131.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Scaler scales nothing | TR-T131-1 | Killed |
| Fixed-6 scaling in list | TR-T131-2 | Killed |
| Fixed-6 scaling in detail Amount | TR-T131-3 | Killed (only by T131) |
| Fixed-6 scaling in detail Paid | TR-T131-4 | Killed |
| Fixed-6 scaling in detail difference | TR-T131-5 | Killed |
| Fixed-6 scaling in receipt Amount | TR-T131-6 | Killed (only by T131) |
| Receipt base units scaled | TR-T131-7 | Killed |
| Decimals capped at 18 | TR-T131-8 | Killed |
| No zero before point | TR-T131-9 | Killed |
| Trailing zeros kept | TR-T131-10 | Killed |
| Leading zeros kept | TR-T131-11 | Killed |
| Zeros inside fraction dropped | TR-T131-12 | Killed |
| `toBaseUnits` fraction padded short | TR-T131-13 | Killed |
| Display shifts for itself | TR-T131-14 | Killed (only by T131) |
| One zero too many before point | TR-T131-15 | Killed |
| Zero-decimal amount loses trailing zeros | TR-T131-16 | Killed |

### 4.3 Notable rows

- **TR-T131-3** (detail Amount fixed 6) and **TR-T131-6** (receipt Amount fixed 6) are killed only by T131, closing the two measured holes from Phase 0.
- **TR-T131-14** (a display shifts for itself) is also killed only by T131, by AC4's source scan.
- **TR-T131-4 and TR-T131-5** (detail Paid/difference fixed 6) are killed by T131 and also by existing T100/T101 suites, so T131 acts as a second line there.
- **TR-T131-16** (zero-decimal amount loses trailing zeros) is primarily T133's subject; in T131 it proves the no-decimals case can fail.

## 5 · What the suite adds

Per the self-review, three rows are killed only by this suite:

| Row | Mutant |
|---|---|
| TR-T131-3 | detail Amount scaled by a fixed 6 |
| TR-T131-6 | receipt Amount scaled by a fixed 6 |
| TR-T131-14 | a screen that shifts for itself, correctly, escapes the value test |

The other twelve regular rows are also caught by earlier suites (T98, T99, T100, T101, T114, T130), so T131 provides both new coverage and a second line of defense.

## 6 · Notable implementation strengths

1. **Tests-only, no production risk.** The suite pins behavior without changing code.
2. **Literal expected values.** Every displayed string is hard-coded; the scaler is never used to compute expected values.
3. **Closes both measured holes.** Detail Amount and Receipt Amount are driven at 0, 2, 6, 8, 18, and 255 decimals, so a fixed-6 mutant fails.
4. **All six states/positions covered.** The list test includes a row for each decimals value; detail tests cover underpaid and overpaid; receipt tests cover scaled amount plus raw base units.
5. **Edge-case scaler tests.** Covers fewer/as many/one-more digits than decimals, leading/embedded/trailing zeros, all zeros, uint256-max, and 27 decimals.
6. **Round-trip assertions.** Each scaler edge case asserts `toBaseUnits(scaleBaseUnits(amount, decimals), decimals) === amount`.
7. **Source scan for render path.** AC4 scans production TSX for amount-bearing expressions rendered between tags and asserts only known `scaleBaseUnits(...)` calls and the receipt's intentional raw base units exist.
8. **Sentinel for the scan.** Proves the regex catches raw amount renders and multi-line expressions.
9. **Reuses captured live bodies.** The receipt and invoice fixtures are verbatim from T114/T100/T101; only `amount` and `tokenDecimals` change.
10. **No existing suite modified.** The new tests stand alone.

## 7 · Notes and limitations

1. **AC4 is a text match, not an AST parse.** It looks for `{...}` between two tags. An amount passed as a prop to a component that renders it would escape detection. None does today.
2. **Row 16 is T133's subject.** The zero-decimals case here proves it can fail, but full zero-decimal wording belongs to T133.
3. **Rows 15 and 16 interact.** When run beside each other, the baseline lost cases; run alone the baseline is 4002/4002. The harness correctly attributes each row independently.
4. The live endpoint was not verified in this review.

## 8 · Conclusion

T131's test suite effectively closes the two measured scaling holes and pins every amount display to use its own token decimals. The direct scaler tests are thorough, the source scan guards against new render paths, and the mutation harness killed every regression. The whole suite remains at **4002 / 4002**.

**Recommended verdict: accept the tests for T131.**

---

| | |
|---|---|
| **Named suite** | 36 / 36 |
| **Whole suite** | 4002 / 4002 |
| **Harness (independent run)** | 15 / 15 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
