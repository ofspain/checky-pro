<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T122 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T122 — Address-poisoning warning on receipt (`tasks.md:226`, `:183`; R55) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/addressPoisoningWarningOnReceipt.test.tsx` | **13 / 13 passed** |
| `vitest run` (all invoice suites) | **214 / 214 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3802 / 3802 passed**, 104 files |

## 2 · Test suite summary

The named suite is `addressPoisoningWarningOnReceipt.test.tsx`:

- **13 vitest tests** across **8 ACs** (AC1–AC8).
- **13 mutation-harness rows**: 1 canary, 12 killable.
- Phase 10 reports **12 / 12 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Flagged ATTESTED/HELD receipts show warning after status | 2 | Strong. Exact region lines asserted. |
| AC2 | Unflagged receipt shows none | 1 | Strong. Status line asserted first. |
| AC3 | Warning is inside `StatusRegion` | 1 | Strong. Checks inside and outside the region. |
| AC4 | Unreadable payment claims nothing | 3 | Strong. 500, missing payment, non-boolean flag all show only `statusFailed`. |
| AC5 | Signed receipt unchanged | 2 | Strong. 16 fields exact; still only two requests. |
| AC6 | Only receipt's own payment's flag counts | 2 | Strong. Both permutations tested. |
| AC7 | Warning is T121 value, no address naming | 1 | Strong. Verifies catalogue value; scans region text nodes for address. |
| AC8 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| A case killed only by its REACHED line | Found in Phase 7 for three cases, measured by pass 2 (rows 11–13). |
| "No warning" passes before payment read lands | AC2 and AC6 assert status line exactly; rows 2, 3, 7 kill them. |
| Failure cases pass because receipt failed | Each asserts region is exactly status-failed line; row 6 kills them. |
| "Outside region" scan passes over nothing | First finds warning inside; row 5 kills it. |

## 5 · Quality observations

### Strengths

1. **Status line as REACHED.** AC2 and AC6 assert the status line exactly before checking warning absence, so the payment read must have landed.
2. **Region-scoped warning.** AC3 checks the warning is inside `[role="status"]` and not in any other `main p`.
3. **Exact region-line assertions.** AC1 and AC4 compare the full list of region paragraphs, preventing extra or missing lines.
4. **Signed fields guarded.** AC5 asserts the 16 field rows are exactly T114's and that none contains the warning text.
5. **Request count pinned.** AC5 asserts still only two requests (receipt + payments), no extra fetch for the flag.
6. **Own-payment matching.** AC6 tests both permutations of two payments, proving the receipt's own `paymentUuid` match is used.
7. **T121 copy reuse.** AC7 imports `en.invoice.addressPoisoningWarning` and asserts it matches the frozen wording.
8. **Address-name scan.** AC7 joins text nodes and asserts the sender's address does not appear in the region.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. Three Phase 7 cases were initially killed only by their REACHED line; pass 2 added rows 11–13 to kill them on their own assertions.

## 6 · Conclusion

T122's test suite is precise, vacuity-free, and green. It proves the receipt view shows the T121 warning for flagged payments, keeps it inside the announced status region, preserves the signed receipt fields, and does not invent warnings when the payment cannot be read. The mutation harness killed every killable regression, and the whole suite remains at **3802 / 3802**.

**Recommended verdict: approve the tests for T122.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **All invoice suites** | 214 / 214 |
| **Whole suite** | 3802 / 3802 |
| **Harness (Phase 10 reported)** | 12 / 12 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
