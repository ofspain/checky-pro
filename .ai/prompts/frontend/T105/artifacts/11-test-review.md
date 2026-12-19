<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T105 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T105 — Forward path order (`tasks.md:202`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3610 / 3610 passed**, 89 files |

## 2 · Test suite summary

The named suite is `paymentForwardPathRendersInOrder.test.tsx`:

- **22 vitest tests** across **4 ACs** (AC1-AC4).
- **23 mutation-harness rows**: 1 canary, 22 killable.
- Phase 10 reports **22 / 22 killable killed**, 0 survivors, 0 broken, 0 disagreements. Row 8 was broken in pass 1 (tag mismatch), repaired, and measured alone.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Six forward states in order, only current marked | 7 | Strong. Parametrised over all six states; asserts exact step texts and order; asserts exactly one `aria-current="step"` + `font-semibold` marker. |
| AC2 | Truthful marking; FINALIZED/HELD wording | 3 | Strong. ATTESTED case asserts the other five items have no attributes at all; FINALIZED case asserts "pending" appears only there; HELD case asserts no path and no "pending". |
| AC3 | Reader behaviour and request count | 9 | Strong. Two payments in server order with different current steps; malformed states/paymentUuids fail the whole read; empty payments; no second request. |
| AC4 | Copy and record | 3 | Strong. Frozen-copy case pins every word; no key-name leaks; `tasks.md` record checked. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Payments absence passes because invoice never rendered | `detail()` asserts `main > dl`; reader-failure cases assert invoice reference remains visible. |
| "Exactly one step marked" passes over empty list | Marked set must equal `[[index, 'step', 'font-semibold']]` and step texts must equal all six names. Rows 6 and 7 kill it. |
| "Nothing else marked" passes because selector misses a mark | ATTESTED case requires the other five items to carry no attributes at all. Row 4 kills it. |
| "No pending" for HELD passes because nothing rendered | HELD case asserts "On hold" status first. Row 11 kills it. |
| Failed read passes because list was never going to render | Bad item sits beside a good ATTESTED payment. Rows 12 and 13 kill it. |
| Order passes because both payments read the same | Two payments are SEEN and ATTESTED with different steps. Rows 16 and 17 kill it. |
| Copy cases read the catalogue | Step names and frozen-copy cases pin the words. Rows 21 and 22 kill them. |

## 5 · Quality observations

### Strengths

1. **Parametrised state coverage.** A single `it.each` covers all six forward states with live SEEN/FINALIZED/ATTESTED bodies and synthetic CREATED/WATCHING/CONFIRMING ones.
2. **Strong marking assertion.** The test asserts both the positive (current step has `aria-current="step"` and `font-semibold`) and the negative (all other items have no attributes at all).
3. **Real local-stack fixtures.** SEEN, FINALIZED, and ATTESTED bodies are captured from the running platform, making the tests representative.
4. **Reader failure coverage.** Unknown state, lowercase state, invoice state, missing state, missing `paymentUuid`, and numeric `paymentUuid` all correctly fail the whole read.
5. **No second request.** The test counts payments endpoint calls and asserts exactly one.
6. **Frozen-copy pinning.** Every user-facing string in the payment section is pinned word for word, including the distinct FINALIZED status line.
7. **No key leaks.** The suite scans rendered text for catalogue key patterns.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10; Phase 10 only hardened vacuity resistance.
2. Row 8 was broken in the first harness pass (opening `<ol>` changed to `<ul>` without matching closing tag); this was repaired and the row was killed. The break was a parse failure, not a false negative.
3. The `tasks.md` record case is a structural check and does not run through Vitest; it was measured by hand and passed.

## 6 · Conclusion

T105's test suite is compact, vacuity-free, and green. It covers every acceptance criterion, the mutation harness kills every killable regression, and the whole suite remains at **3610 / 3610**.

**Recommended verdict: approve the tests for T105.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 3610 / 3610 |
| **Harness (Phase 10 reported)** | 22 / 22 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
