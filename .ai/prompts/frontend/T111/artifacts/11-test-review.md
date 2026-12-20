<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T111 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T111 — HELD before attestation is neutral (`tasks.md:209`, R56, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx` | **12 / 12 passed** |
| `vitest run` (all invoice suites) | **78 / 78 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3666 / 3666 passed**, 95 files |

## 2 · Test suite summary

The named suite is `heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx`:

- **12 vitest tests** across **6 ACs** (AC1-AC6).
- **11 mutation-harness rows**: 1 canary, 10 killable.
- Phase 10 reports **10 / 10 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Live no-receipt HELD reads "On hold, no receipt issued"; absent reads as none | 2 | Strong. Live T108 body; body without `receiptUuid` key. |
| AC2 | Neutral: no reason words in entry text/attributes; no blocked sender address on screen | 2 | Strong. Forbidden-word list scanned; `fromAddress` asserted present then excluded from whole document. |
| AC3 | HELD with receipt reads "On hold"; other states unaffected | 2 | Strong. HELD with `receiptUuid`; non-HELD state with/without receipt. |
| AC4 | `receiptUuid` reader strictness | 3 | Strong. Number, boolean, object each fail whole read. |
| AC5 | Frozen words; record | 1 | Strong. Pin + `tasks.md` record. |
| AC6 | T110 announcement uses neutral words | 2 | Strong. No announcement on arrival; polled SEEN → held-without-receipt announces "Payment status: On hold, no receipt issued" once. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No reason word" passes over empty entry | Scan first finds the neutral words. Row 4 kills it. |
| "Sender nowhere" passes because body has no sender | `fromAddress` is asserted present. Row 5 kills it. |
| "Neutral for live body" passes because body has receipt | `attestedAt` and `receiptUuid` asserted null. Row 11 kills it. |
| "With receipt, On hold" passes because no receipt reached entry | Row 10 kills it. |
| Announcement case passes on arrival lines | Asserts no line on arrival first. Row 9 kills it. |
| Reason word outside catalogue | Scan reads rendered text and attributes. Row 5 catches component-side leak. |

## 5 · Quality observations

### Strengths

1. **Receipt-aware status function.** `statusKey` is the single source of truth for HELD wording, used by both the entry and T110's announcement.
2. **Strong neutral-copy scan.** Both entry text and all attributes are scanned for forbidden reason words.
3. **Blocked sender excluded.** The live body's real `fromAddress` is proven not to leak anywhere on the screen.
4. **Reader strictness.** Non-string/non-null `receiptUuid` values fail the whole payments read.
5. **Announcement consistency.** T110's polling announcement is tested to use the neutral HELD words when a payment becomes held without a receipt.
6. **Dependent suites updated.** T105, T108, and T110 pins that asserted no-receipt HELD wording were updated with comments.
7. **Frozen copy pinned.** The exact "On hold, no receipt issued" string is pinned in a test.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10; it remained 12 tests across 6 ACs.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. AC5 combines the frozen-copy pin and the record into one test, which is acceptable since both are mechanical assertions.

## 6 · Conclusion

T111's test suite is comprehensive, vacuity-free, and green. It covers the receipt-aware HELD status, neutrality requirements, reader strictness, and announcement consistency. The mutation harness kills every killable regression, and the whole suite remains at **3666 / 3666**.

**Recommended verdict: approve the tests for T111.**

---

| | |
|---|---|
| **Named suite** | 12 / 12 |
| **All invoice suites** | 78 / 78 |
| **Whole suite** | 3666 / 3666 |
| **Harness (Phase 10 reported)** | 10 / 10 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
