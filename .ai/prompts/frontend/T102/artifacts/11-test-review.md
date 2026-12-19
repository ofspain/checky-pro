<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T102 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T102 — Expired invoice (`tasks.md:197`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/expiredInvoiceShownAsExpired.test.tsx` | **20 / 20 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3496 / 3496 passed**, 86 files |

The whole-suite count remains **3496 / 3496**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `expiredInvoiceShownAsExpired.test.tsx`:

- **20 vitest tests** across **5 ACs**.
- **18 mutation-harness rows**: 1 canary, 17 killable.
- Phase 8/10 harness result: **17 / 17 killable killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | EXPIRED reads "Expired" in list and detail | 3 | Strong. Live EXPIRED body in list and detail; asserts "Open" does not appear. |
| AC2 | State is server's, never client's clock | 6 | Strong. OPEN with past `expiresAt` reads "Open"; EXPIRED with future `expiresAt` reads "Expired"; `Date.now()` stubbed and state unchanged; source scan forbids clock usage. |
| AC3 | EXPIRED detail hides Pay to; others keep it | 7 | Strong. EXPIRED hides Pay to; OPEN, PAID, UNDERPAID, OVERPAID, HELD keep it; asserts address string is nowhere on EXPIRED screen. |
| AC4 | Other fields unchanged for EXPIRED | 2 | Strong. Asserts Reference, Amount, Token, Chain, Created, Expires still render in order. |
| AC5 | No new key; no key leaks; `tasks.md` | 2 | Strong. No new catalogue key; key-leak scan across states; `tasks.md` record. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| "No Pay to" passes because nothing rendered | Each EXPIRED case asserts state "Expired" or live reference first; AC4 asserts the six other labels in order. |
| `not.toContain(PAY_TO)` over an empty label set | AC3's five keep-cases read "Pay to" from the same list; rows 2-6 kill them. |
| The address hidden only from the label, still in the text | Live case also asserts address string is nowhere; rows 12 (label kept, value empty) and 13 (address in Chain) kill it. |
| The clock cases pass because the fake clock never took | `at()` asserts `Date.now()` equals the set time before rendering. |
| The clock cases pass because nothing reads the clock in the list | Rows 9-10 are killed by scan; rows 16-17 put clock in reader and list cases kill them. |
| The "same under both clocks" case compares two nulls | Asserts the first render is not null. |
| The scan passes because its pattern or stripper is dead | Three sentinels: two clock reads found, one comment ignored; each file asserted longer than 1000 characters. |
| "Open appears nowhere" passes because nothing rendered | Each asserts "Expired" first; row 11 (EXPIRED reads Open) kills all three AC1 cases. |

## 5 · Quality observations

### Strengths

1. **State is explicitly server-derived.** AC2 tests both directions of clock independence and includes a source scan, making the no-client-clock rule hard to violate silently.
2. **Pay-to hiding is thoroughly tested.** Not only is the label absent, but the address string itself is asserted to be nowhere on the EXPIRED screen.
3. **All five non-expired states keep Pay to.** The suite tests OPEN, PAID, UNDERPAID, OVERPAID, and HELD, ensuring the condition is not accidentally broadened.
4. **Vacuity hunters are well-addressed.** Phase 10 identified that rows 9-10 only kill via scan, and rows 16-17 were added to kill list clock cases through rendered behaviour.
5. **No new catalogue key needed.** Reuse of existing keys keeps the change minimal.
6. **Sentinels validate the source scan.** The clock-usage scan is proven to find real code, ignore comments, and not be dead.

### Minor notes (no action required)

1. No suite change was needed in Phase 10; the existing 20 cases cover all ACs.
2. The only case not killed by a production mutant is the `tasks.md` record, which is expected.

## 6 · Conclusion

T102's test suite is precise, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; there are no equivalent survivors needed; and the whole suite remains at **3496 / 3496**.

**Recommended verdict: approve the tests for T102.**

---

| | |
|---|---|
| **Named suite** | 20 / 20 |
| **Whole suite** | 3496 / 3496 |
| **Harness** | 17 / 17 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
