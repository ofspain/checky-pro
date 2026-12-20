<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T115 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T115 — Hold after attested reorg (`tasks.md:216`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptShowsHoldAfterAttestedReorg.test.tsx` | **17 / 17 passed** |
| `vitest run` (all invoice suites) | **146 / 146 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3734 / 3734 passed**, 99 files |

## 2 · Test suite summary

The named suite is `receiptShowsHoldAfterAttestedReorg.test.tsx`:

- **17 vitest tests** across **5 ACs** (AC1–AC5).
- **15 mutation-harness rows**: 1 canary, 14 killable.
- Phase 10 reports **14 / 14 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Hold shows beside unchanged receipt; attested shows "Attested"; status from matching payment; one receipt then one payments read | 4 | Strong. Asserts exact status line, 16 rows, six verbatim signed values, and request order. |
| AC2 | Unknown status never reads as "Attested" | 8 | Strong. Covers 500, 404, network, unreadable list, missing payment, and three receipt-failure cases (not found, unreadable, malformed). Each asserts `receipt.statusFailed` and no "Attested". |
| AC3 | Held entry with receipt links it; pre-attestation held does not | 3 | Strong. Link presence, navigation, and T112 boundary case. |
| AC4 | Nothing names a reason | 1 | Strong. Blocklist scan of text and attributes. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Unknown, never Attested" passes on blank screen | Each case asserts region line exactly and receipt unchanged. Rows 4, 5, 12 kill them. |
| "No payments read" passes over empty request log | Each first asserts receipt's own outcome line. Rows 14, 15 kill them. |
| "Its own payment" passes because invoice has one payment | Two payments, other ATTESTED listed first. Row 6 kills it. |
| "No reason" passes because hold never rendered | Region must read "On hold" first. Row 10 kills it. |
| "Receipt unchanged" checks only labels | Six signed values compared verbatim plus all sixteen labels. |

## 5 · Quality observations

### Strengths

1. **Server-truth status.** The status line is derived from the payments list, never inferred from the receipt itself.
2. **Request order pinned.** AC1 asserts `[GET receipt, GET payments]` exactly, preventing premature or duplicate payments reads.
3. **Receipt-failure isolation.** AC2 verifies no payments request is sent when the receipt is not found, unreadable, or malformed.
4. **Matching precision.** A second payment listed first with a different `paymentUuid` ensures the status comes from the receipt's own payment.
5. **Reason-word blocklist.** AC4 scans both text and attributes, enforcing R56.
6. **T112 boundary case.** AC3 includes a pre-attestation HELD with `receiptUuid: null`, confirming no link is rendered.
7. **T114 updates recorded.** T114's request-count and row-count assertions were updated with comments citing T115 D4.
8. **Census pins updated.** Generated-client and design-system censuses include the new call and keys.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. The held-after-attestation body is built from the live T114 payment because the backend does not yet enter that state (FU-T115-1). This is noted in the test comment.

## 6 · Conclusion

T115's test suite is precise, vacuity-free, and green. It proves the receipt view shows a post-attestation hold, links a held entry's receipt, and never fabricates "Attested" when the state cannot be known. The mutation harness killed every killable regression, and the whole suite remains at **3734 / 3734**.

**Recommended verdict: approve the tests for T115.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **All invoice suites** | 146 / 146 |
| **Whole suite** | 3734 / 3734 |
| **Harness (Phase 10 reported)** | 14 / 14 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
