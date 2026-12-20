<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T119 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T119 — Unknown token condition (`tasks.md:220`, `:181`; R39) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx` | **17 / 17 passed** |
| `vitest run` (all invoice suites) | **171 / 171 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3759 / 3759 passed**, 101 files |

## 2 · Test suite summary

The named suite is `unknownTokenAndConfirmationCountShownTruthfully.test.tsx`:

- **17 vitest tests** across **5 ACs** (AC1–AC5).
- **14 mutation-harness rows**: 1 canary, 13 killable.
- Phase 10 reports **13 / 13 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Reader requires a whole, non-negative count | 5 | Strong. Covers absent, string, negative, fractional, and null counts; each fails the whole read. |
| AC2 | Before finality, count shown as exact digits | 4 | Strong. WATCHING after reorg, SEEN, CONFIRMING, and a 7-digit count to defeat localization. |
| AC3 | From finality on, no count | 5 | Strong. FINALIZED, ATTESTED, HELD-after-FINALIZED, FINALIZED-with-nonzero-count, CREATED. Each asserts status words first and labels exactly. |
| AC4 | Nothing else changes | 2 | Strong. Count-only refresh updates silently; no "unknown token" copy in catalogue or screen. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No count" passes on missing entry | Each case asserts status words first; entry holds exactly status label. Rows 2 and 6 kill them. |
| "Exactly its digits" passes because count is small | 1234567 would localize to "1,234,567". Row 7 kills it. |
| "Announces nothing" passes because no refresh ran | Count must change from 2 to 3 first. Row 12 kills it. |
| Unknown-token scan passes over empty catalogue | First finds the confirmations label. Row 13 kills it. |
| Reader cases pass because screen failed for another reason | Each body differs only in `confirmations`. |

## 5 · Quality observations

### Strengths

1. **Strict reader coverage.** Five distinct count violations all fail the whole payments read.
2. **Localization guard.** The 1,234,567 case proves `String(confirmations)` is used, not `toLocaleString`.
3. **State-bound visibility.** Counting states (WATCHING, SEEN, CONFIRMING) are tested; post-finality and CREATED are excluded.
4. **REACHED assertions.** Absence cases assert status text before checking the count is missing.
5. **Exact label pins preserved.** AC3 asserts the entry holds only the status label for non-counting states.
6. **T110 diff unchanged.** The count-only refresh case verifies no status announcement.
7. **No unknown-token invention.** AC4 scans both catalogue values and rendered screen text.
8. **Verbatim live bodies.** Fixtures are copied from T105/T106/T108 suites, cited in comments.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. Existing T105 label pins (`paymentForwardPathRendersInOrder`) were updated to include the count label and value for counting states; this is recorded, not loosened.

## 6 · Conclusion

T119's test suite is precise, vacuity-free, and green. It enforces a strict confirmation-count reader, shows the count only before finality, hides it afterwards, and prevents any unknown-token copy from appearing. The mutation harness killed every killable regression, and the whole suite remains at **3759 / 3759**.

**Recommended verdict: approve the tests for T119.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **All invoice suites** | 171 / 171 |
| **Whole suite** | 3759 / 3759 |
| **Harness (Phase 10 reported)** | 13 / 13 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
