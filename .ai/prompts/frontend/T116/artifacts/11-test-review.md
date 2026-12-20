<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T116 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T116 — Receipt not cached (`tasks.md:217`, R34, R57) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptNeverCachedClientSide.test.tsx` | **8 / 8 passed** |
| `vitest run` (all invoice suites) | **154 / 154 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3742 / 3742 passed**, 100 files |

## 2 · Test suite summary

The named suite is `receiptNeverCachedClientSide.test.tsx`:

- **8 vitest tests** across **4 ACs** (AC1–AC4).
- **13 mutation-harness rows**, of which **1 was BROKEN and retired**.
- Phase 10 reports the remaining **11 / 11 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Service worker never caches either read | 3 | Strong. Asserts `isNetworkOnlyRequest` for receipt and payments paths; asserts `isCacheableRequest` false; cites T11's receipt row. |
| AC2 | Showing a receipt stores nothing | 3 | Strong. Spies installed before render; covers attested receipt, held receipt, and invoice-detail → receipt link; asserts no `setItem`, `caches.open`, `indexedDB.open`; asserts storage holds no receipt value. |
| AC3 | No invoices module names a storage API | 1 | Strong. Reads every non-test production file under `features/invoices/`, strips comments, asserts `ReceiptScreen.tsx` read, pattern catches synthetic violation. |
| AC4 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Nothing stored" passes because no receipt rendered | Signature must be on screen first. The canary kills all three. |
| `caches`/`indexedDB` spies pass because code reaches different globals | Stubs asserted to be the globals. Rows 4 and 5 reach them through `globalThis` and are killed. |
| The scan passes over nothing | Scan must have read `ReceiptScreen.tsx`'s real code, and pattern must catch synthetic violation. Rows 9 and 10 are killed only by it. |
| NetworkOnly cases pass because predicate never sees path | Rows 11 and 12 make exactly those paths cacheable and are killed. |

## 5 · Quality observations

### Strengths

1. **Spies before render.** The `beforeEach` stubs `caches`/`indexedDB` and spies on `Storage.prototype.setItem` before any test renders, avoiding the late-spy vacuity.
2. **Stub reachability asserted.** `expectNothingStored` checks the global APIs are the exact stubs, making "not called" meaningful.
3. **REACHED guard.** Every runtime case asserts the signature is visible before the negative storage checks.
4. **Three scenarios.** Attested receipt, held receipt, and the invoice-detail link flow are all covered.
5. **T11 citation, not restatement.** AC1 reads T11's test file and asserts the receipt row is still present, while also using `apiRequestPolicy` directly for the two paths.
6. **Source scan excludes tests.** Filters `.test.ts(x)` files so the test's own regex literals do not false-positive.
7. **Comment stripping and sentinel.** Strips `//` and `/* */` comments; asserts `ReceiptScreen.tsx` was read; asserts pattern catches a synthetic violation.
8. **No production change.** The task is entirely test-based; any scan hit would be a production violation.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The broken row (TR-T116-8) was correctly retired because mutating `NETWORK_ONLY_PATH_PREFIXES` caused a file-load failure that prevented measurement.
3. The `tasks.md` record case is a structural file read, measured by hand, and passed.

## 6 · Conclusion

T116's test suite is precise, vacuity-free, and green. It proves the receipt is never cached by the service worker and never stored in client storage, without modifying production code. The mutation harness killed every killable regression, and the whole suite remains at **3742 / 3742**.

**Recommended verdict: approve the tests for T116.**

---

| | |
|---|---|
| **Named suite** | 8 / 8 |
| **All invoice suites** | 154 / 154 |
| **Whole suite** | 3742 / 3742 |
| **Harness (Phase 10 reported)** | 11 / 11 killable killed, 1 broken retired, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
