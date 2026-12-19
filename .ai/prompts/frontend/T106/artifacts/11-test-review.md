<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T106 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T106 — Reorg CONFIRMING to SEEN (`tasks.md:203`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3623 / 3623 passed**, 90 files |

## 2 · Test suite summary

The named suite is `stateMachineShowsReorgReversalsTruthfully.test.tsx`:

- **13 vitest tests** across **4 ACs** (AC1-AC4).
- **14 mutation-harness rows**: 1 canary, 13 killable.
- Phase 10 reports **13 / 13 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Backward move shown, with time, in current state | 4 | Strong. Live SEEN → WATCHING; synthetic CONFIRMING → SEEN; forward-again ATTESTED; HELD. Each asserts status, moved-back time, and current step. |
| AC2 | No line when not reorged; no earlier state named | 3 | Strong. Null and absent `reorgedAt` show no line; "no state named" asserts the moved-back label is present and excludes every other step name and the word "from". |
| AC3 | Reader behaviour | 4 | Strong. Number/object/boolean `reorgedAt` fail the read; mixed reorged/non-reorged payments show line only on the reorged one. |
| AC4 | Copy and record | 2 | Strong. Frozen-copy pin for the label; `tasks.md` record checked. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No moved-back line" passes because nothing rendered | Null and absent cases require labels to equal exactly `["Status"]`. Row 14 kills it. |
| "Names no earlier state" passes over empty line | Asserts the moved-back label is present first. Row 2 kills it. |
| The time case passes on any `<time>` | Asserts `dateTime` equals `reorgedAt` as sent. Row 9 kills it. |
| Failed read passes because list never renders | Bad body sits beside a good payment that renders without it. Rows 6 and 7 kill it. |
| The "any state" claim is only shown for SEEN | WATCHING, ATTESTED, and HELD each assert the line. Rows 3 and 4 kill it. |
| The fields could be the status label twice | Labels asserted in order and by value. Row 10 kills it. |

## 5 · Quality observations

### Strengths

1. **Live + synthetic fixture pairing.** SEEN → WATCHING is captured from the real stack; CONFIRMING → SEEN is built from code and clearly labelled.
2. **Historical reversal is separated from current position.** The forward-again ATTESTED case proves the moved-back line stays even after the payment recovers.
3. **No state inference.** The "names no state" case actively searches for any step name outside the path and the word "from".
4. **Reader strictness with optional tolerance.** Tests cover both malformed `reorgedAt` (fails read) and absent `reorgedAt` (treated as null).
5. **T105 compatibility.** Null/absent cases assert the entry matches the T105 shape exactly, preventing regression.
6. **Frozen-copy pinning.** The exact moved-back label is pinned verbatim.
7. **Mixed-payment case.** A side-by-side reorged and non-reorged payment verifies per-payment `reorgedAt` handling.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10; Phase 10 only hardened vacuity resistance.
2. The implemented copy "Moved back by a chain reorganisation" differs from the brief's proposed "after"; the frozen-copy test pins the implemented wording.
3. The `tasks.md` record case is a structural file read, measured by hand, and passed.

## 6 · Conclusion

T106's test suite is thorough, vacuity-free, and green. It covers every acceptance criterion, the mutation harness kills every killable regression, and the whole suite remains at **3623 / 3623**.

**Recommended verdict: approve the tests for T106.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3623 / 3623 |
| **Harness (Phase 10 reported)** | 13 / 13 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
