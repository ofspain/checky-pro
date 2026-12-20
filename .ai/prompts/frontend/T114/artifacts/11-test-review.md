<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T114 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T114 — Receipt at attestation (`tasks.md:215`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx` | **35 / 35 passed** |
| `vitest run` (all invoice suites) | **129 / 129 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3717 / 3717 passed**, 98 files |

## 2 · Test suite summary

The named suite is `receiptShowsVerifiableFieldsAtAttested.test.tsx`:

- **35 vitest tests** across **6 ACs** (AC1–AC6).
- **36 mutation-harness rows**, of which **1 was retired as equivalent**.
- Phase 10 reports the remaining **34 / 34 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Every signed field in signed order, amount scaled | 3 | Strong. Labels matched to catalogue keys in contract order; values compared against the live body's key order; scaled amount asserted. |
| AC2 | ATTESTED entry links receipt | 2 | Strong. Exactly one receipt link inside the attested entry; navigation to receipt screen verified. |
| AC3 | Not-found and failure handling | 7 | Strong. Unknown receipt, other merchant, malformed id, 403, 500, network failure, invalid body. Each asserts exact status copy and no field rows. |
| AC4 | Strict reader | 21 | Strong. Removes each of the 15 required fields, plus type/edge mutations. No partial render. |
| AC5 | MERCHANT gate | 1 | Strong. Non-MERCHANT redirected home, no receipt request. |
| AC6 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Fields shown" passes on any order | Values compared with the live body's own key order. Row 4 kills it. |
| A failure case passes on a blank screen | Each asserts its status line exactly and no field rows. Rows 9, 11, 16, 19 kill them. |
| "Another merchant's reads the same" passes because both are blank | Region must say "not found", then whole text must match. |
| "No request" for malformed id passes over empty mock | Same helper records receipt requests in AC1; row 10 kills it. |
| The link case passes on a link elsewhere | Requires exactly one receipt link, inside the attested entry. Rows 2 and 3 kill it. |
| The no-timer case passes because spy is late | Spy installed before render. Row 17 kills it. |
| The role gate passes because route never rendered | Location must be `/app/home`. Row 18 kills it. |

## 5 · Quality observations

### Strengths

1. **Spec-driven boundaries.** AC3 distinguishes 404 → "No receipt was found" from 403/500/network → "The receipt could not be loaded", matching the spec.
2. **Strict reader coverage.** 21 tests systematically remove or mistype every required field, preventing silent partial-receipt renders.
3. **Order-sensitive field assertion.** AC1 compares values in the live body's key order, so field swaps fail.
4. **Dual amount display.** Scaled amount and base-unit amount are both asserted.
5. **Single-fetch guard.** AC1 asserts no `setInterval` and no long `setTimeout`, preventing accidental polling.
6. **Malformed-id request suppression.** AC3 confirms no network call is made for an invalid id.
7. **T112 guard reused.** AC2's link assertions inherit T112's coverage for pre-ATTESTED states.
8. **Role gate.** AC5 asserts redirect and no receipt read, not just absence of UI.
9. **Verbatim live bodies.** The 200 and 404 fixtures are copied from the actual stack responses.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. One equivalent mutant (dropping `Array.isArray` from the reader) was retired and removed from production, so it is correctly excluded from the kill count.
3. TR-T114-2 (any payment carrying a receipt links it) is killed inherited by T112; T114 intentionally relies on that guard.

## 6 · Conclusion

T114's test suite is comprehensive, vacuity-free, and green. It verifies the new receipt route and screen, enforces strict reading, preserves the pre-ATTESTED guard, and keeps the whole suite at **3717 / 3717**.

**Recommended verdict: approve the tests for T114.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **All invoice suites** | 129 / 129 |
| **Whole suite** | 3717 / 3717 |
| **Harness (Phase 10 reported)** | 34 / 34 killable killed, 1 retired equivalent, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
