<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T120 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T120 — Confirmation count (`tasks.md:224`, `:182`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/confirmationCountShownAgainstRequired.test.tsx` | **11 / 11 passed** |
| `vitest run` (all invoice suites) | **182 / 182 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3770 / 3770 passed**, 102 files |

## 2 · Test suite summary

The named suite is `confirmationCountShownAgainstRequired.test.tsx`:

- **11 vitest tests** across **5 ACs** (AC1–AC5).
- **10 mutation-harness rows**: 1 canary, 9 killable.
- Phase 10 reports **9 / 9 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Field is the count alone | 4 | Strong. Ethereum WATCHING, SEEN, CONFIRMING; built Tron SEEN. Each asserts exact digits. |
| AC2 | Entry names no threshold | 4 | Strong. Text-node scan excludes dates; no `required/target/remaining/needed`, no `of N`, no `N/M`; only number is the count. |
| AC3 | Catalogue holds no threshold copy | 1 | Strong. Comments stripped; scans keys and values; excludes non-confirmation templates. |
| AC4 | Contract offers no threshold | 1 | Strong. Reads `payments.yaml`; asserts `PaymentResponse` contains `confirmations` and `confirmedAt` only. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Word scan over fused text | Found and fixed in Phase 7: text nodes joined apart. Row 6 now kills all four AC2 cases. |
| Sentinel dies before scan | Found and fixed in Phase 7: sentinel is the key alone. |
| "Only number is count" passes because dates matched away by string | `<time>` elements removed structurally. Row 5 kills it. |
| Contract case passes over empty key list | First finds `paymentUuid`. Rows 9 and 10 kill it. |
| Tron case duplicates SEEN | Only it is reached by row 4. |

## 5 · Quality observations

### Strengths

1. **Phase 7 defects fixed in code.** The `textContent` word-boundary bug and the sentinel dying before the scan were both caught and repaired before Phase 11.
2. **Text-node scan.** `undated` walks text nodes and removes `<time>` elements, so threshold words cannot hide in fused labels.
3. **Entry-scoped scan.** AC2 inspects only the payment entry, avoiding pagination false positives.
4. **Catalogue comment stripping.** AC3 strips `//` and `/* */` comments before scanning, satisfying the constraint.
5. **Contract schema guard.** AC4 will fail if `payments.yaml` ever adds a threshold confirmation property.
6. **Tron built body.** The Tron fixture is labelled and explains why it is the tempting case (~19 confirmations).
7. **REACHED guards.** AC2 asserts the count first; AC3/AC4 assert sentinel keys exist before negative scans.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. Two Phase 7 vacuities were explicitly hunted and fixed; the Phase 10 report notes this.

## 6 · Conclusion

T120's test suite is precise, vacuity-free, and green. It proves the confirmation count is shown alone, with no required/target/remaining threshold in the UI, catalogue, or contract. The mutation harness killed every killable regression, and the whole suite remains at **3770 / 3770**.

**Recommended verdict: approve the tests for T120.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **All invoice suites** | 182 / 182 |
| **Whole suite** | 3770 / 3770 |
| **Harness (Phase 10 reported)** | 9 / 9 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
