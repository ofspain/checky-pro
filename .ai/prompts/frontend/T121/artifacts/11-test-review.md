<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T121 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T121 — Address-poisoning warning on payment (`tasks.md:225`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx` | **19 / 19 passed** |
| `vitest run` (all invoice suites) | **201 / 201 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3789 / 3789 passed**, 103 files |

## 2 · Test suite summary

The named suite is `addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx`:

- **19 vitest tests** across **6 ACs** (AC1–AC6).
- **12 mutation-harness rows**: 1 canary, 11 killable.
- Phase 10 reports **11 / 11 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Reader requires a boolean flag | 4 | Strong. Absent, string "true", null, and number 1 all fail the whole read. |
| AC2 | Flagged payment shows warning first in its entry | 4 | Strong. FINALIZED, ATTESTED, HELD-after-FINALIZED, and SEEN flagged bodies. Asserts warning is first child and exactly once. |
| AC3 | Unflagged payment shows none | 7 | Strong. All states from CREATED through HELD; status asserted first; entry opens with `dl`. |
| AC4 | Warning names no address and claims nothing more | 1 | Strong. Verbatim copy pin; address-shape and fraud-word backstops; real body addresses asserted. |
| AC5 | Warning stays with its own payment | 2 | Strong. Two-payment case; look-alike sender case proves no client-side comparison. |
| AC6 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No warning" passes on blank screen | Each case asserts status first and that entry opens with fields. Rows 2 and 3 kill them. |
| Address scan passes because entry shows no address | Backstop; body's own addresses asserted real first. Measurement is the verbatim pin. |
| Look-alike case passes because second entry never rendered | Asserts both entries first. Row 2 kills it. |
| "First in entry" passes because entry empty | Asserts first element is warning `p`. Rows 4 and 6 kill it. |
| Two-payments passes on screen-wide check | Each entry checked on its own. Row 10 kills it. |

## 5 · Quality observations

### Strengths

1. **Verbatim copy as primary guard.** AC4 pins the exact catalogue string first; address/fraud scans are backstops.
2. **Flag-only decision.** The look-alike sender case demonstrates the SPA does not compare addresses.
3. **Warning placement asserted.** AC2 checks the warning is the entry's first child and rendered exactly once.
4. **Entry-scoped checks.** AC4 and AC5 inspect individual entries, avoiding whole-screen false positives.
5. **Text nodes joined apart.** The `words` helper applies the T120 lesson.
6. **REACHED guards.** AC3 asserts status and field-list structure before checking warning absence.
7. **Strict reader.** AC1 rejects four non-boolean flag shapes, failing the whole read.
8. **No earlier pins loosened.** The suite passes without weakening T105–T120 assertions.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. The address/fraud scans are backstops that no mutation reaches because the verbatim pin fails first; they are kept because the copy is frozen.

## 6 · Conclusion

T121's test suite is precise, vacuity-free, and green. It enforces a strict boolean flag, places the warning first in flagged entries, and proves the SPA does not invent warnings from address similarity. The mutation harness killed every killable regression, and the whole suite remains at **3789 / 3789**.

**Recommended verdict: approve the tests for T121.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **All invoice suites** | 201 / 201 |
| **Whole suite** | 3789 / 3789 |
| **Harness (Phase 10 reported)** | 11 / 11 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
