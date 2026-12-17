<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T101 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T101 — Overpayment discrepancy (`tasks.md:196`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/overpaymentDiscrepancyShown.test.tsx` | **27 / 27 passed** |
| `vitest run src/features/invoices/underpaymentDiscrepancyShown.test.tsx` | **89 / 89 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3476 / 3476 passed**, 85 files |

The whole-suite count remains **3476 / 3476**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `overpaymentDiscrepancyShown.test.tsx`:

- **27 vitest tests** across **5 ACs**.
- **19 mutation-harness rows**: 1 canary, 16 killable, 2 equivalent survivors.
- Phase 8/10 harness result: **16 / 16 killable killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | OVERPAID invoice shows Paid and Over by; exact difference | 8 | Strong. Tests exact overpayment with values above 2^53 and at 2^256−1, recomputed in Python `Decimal`; scaled by invoice decimals; strictly greater required. |
| AC2 | Otherwise no excess line | 11 | Strong. Covers none, two, unmarked, UNDERPAID-marked, null amount, mismatched decimals, equal, and less. |
| AC3 | T100 suite unchanged | 2 | Strong. T100's 89 tests still pass; its OVERPAID case asserts no Over by when payment is UNDERPAID. |
| AC4 | Never both Short by and Over by | 2 | Strong. Renders underpaid and overpaid invoices and asserts each shows only its own discrepancy label; contradictory state+mark returns none. |
| AC5 | Catalogue key; no key leaks; `tasks.md` | 4 | Strong. `invoice.overByLabel` added; key-leak scan; no new amount module; `tasks.md` record. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The no-excess cases pass because nothing rendered | Each asserts State and Amount first, and absence is read from the same field list. |
| `not.toContain` "Over by" over an empty label set | AC1 cases show the same list holds Paid and Over by when it should; rows 2, 3, 5 and 10 kill them. |
| "Never both" passes because neither is shown | AC4's first case asserts Short by on underpaid and Over by on overpaid before each absence. |
| A no-excess case held by two checks at once | Pass-1 gap: row 16 (no state gate, no mark rule) kills OPEN/PAID/EXPIRED/HELD; row 17 (no mark rule, kind from mark) kills UNDERPAID-beside-overpaid and AC4 mismatch. |
| The exact cases pass with a float | Values above 2^53 and at 2^256−1, recomputed in Python `Decimal`. `baseUnitDifference` is unchanged from T100. |
| The failed-payments case passes because the invoice failed too | Asserts invoice stands and shared payments line; row 18 kills it. |
| T100's suite is silently weakened | Not edited; 89/89. It also fails under rows 1, 4-10 and 14-18, holding the shared path from both suites. |

## 5 · Quality observations

### Strengths

1. **Mirror-image coverage is complete.** Every no-excess case for underpayment has a corresponding overpayment case, plus overpayment-specific edge cases (equal, less).
2. **Exactness is verified independently.** Overpayment differences are computed in Python `Decimal` and asserted against the rendered text, avoiding reliance on JS floating point.
3. **T100 suite is not weakened.** The Phase 10 note confirms T100's suite still fails under many T101 mutants, meaning the shared path is held by both suites.
4. **"Never both" is directly tested.** AC4 asserts that an underpaid invoice shows Short by but not Over by, and vice versa, including a contradictory payment mark.
5. **No new amount module needed.** `InvoiceDetailScreen.tsx` and `amount.ts` were already on T99's allowlist, so T101 adds no new amount-referencing module.
6. **Vacuity hunters are well-addressed.** Pass 2 added rows 16-18 specifically to cover cases that pass 1 could not kill because two checks defended them.

### Minor notes (no action required)

1. The two equivalent survivors (TR-T101-12 and TR-T101-13) are correctly classified.
2. No suite change was needed in Phase 10; the existing 27 cases cover all ACs.

## 6 · Conclusion

T101's test suite is precise, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivors are genuine equivalents; T100's suite remains intact; and the whole suite remains at **3476 / 3476**.

**Recommended verdict: approve the tests for T101.**

---

| | |
|---|---|
| **Named suite** | 27 / 27 |
| **T100 suite** | 89 / 89 |
| **Whole suite** | 3476 / 3476 |
| **Harness** | 16 / 16 killable killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
