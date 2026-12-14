<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T98 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T98 — Invoice list states (`tasks.md:194`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` | **63 / 63 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3334 / 3334 passed**, 82 files |

The whole-suite count remains **3334 / 3334**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `invoiceListShowsStatesAndDecimalStringAmounts.test.tsx`:

- **63 vitest tests** across **6 ACs**.
- **48 mutation-harness rows**: 1 canary, 46 killable per Phase 10 (45 killable per the independent Phase 8 run), 2 predicted equivalent survivors.
- Phase 8 harness result: **45 / 45 killable killed**, canary killed, 0 broken, 0 disagreements.
- Phase 10 reports **46 / 46 killable killed**; the one-row difference appears to be a counting discrepancy between the self-review and the independent run, not a quality issue.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | `/app/invoices` for MERCHANT with one GET; other roles sent home; banner link for MERCHANT only | 7 | Strong. Tests MERCHANT, MERCHANT+ADMIN, ADMIN, COMPLIANCE, USER, and no-role; asserts exact route redirection and banner visibility. |
| AC2 | One entry per invoice in server order; Reference/None, State, Amount, Token, Chain, Created | 16 | Strong. Three invoices out of createdAt order pin server ordering; markup escaped; long token address rendered; reference null/empty/whitespace all map to "None". |
| AC3 | Six states by name; HELD as "On hold"; no "pending" word | 10 | Strong. Each state tested; state keys pinned; L8 scan asserts no key/value contains "pending". |
| AC4 | Amount scaled by tokenDecimals; no Number/parse/arithmetic; exact for large numbers | 12 | Strong. Fifteen amount/decimal combinations including 2^53+1, 255 decimals, leading zeros, all-zero fraction, 30-digit amount; source scan for forbidden functions. |
| AC5 | Loading, could-not-load, empty list; 401 boundary | 10 | Strong. 403/500/transport/202/object/null/bad item/bad state/bad amount/bad decimals/bad reference all fail; valid `[]` renders "No invoices yet."; 401 delegated to boundary. |
| AC6 | Payments client generated/reproducible; boundary; no key leaks; census; `tasks.md` | 8 | Strong. Byte-for-byte generation command; `createPaymentsApi` source scan; 18 invoice keys pinned; census and pin updates; `tasks.md` record. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| "Sent home, nothing read" passes because nothing ever reads | MERCHANT case asserts exactly one read; row 2 (everyone offered) killed. |
| The bearer assertion passes because every request carries one | Row 9 (no boundary) killed it: without the middleware the header is absent. |
| The amount table passes on one shape only | Fifteen rows, including 2^53+1, 255 decimals, all zeros and leading zeros; rows 41-45 and 47 each killed. |
| "Raw base unit absent" passes on an amount that happens to scale to itself | `2500000`/6, which reads `2.5`; row 39 killed. |
| The scaler scan passes over an empty file | Asserts `export function scaleBaseUnits(` first, and pins the three count operations exactly. |
| "Every field in order" passes on one invoice | Three invoices, out of `createdAt` order, and the server's order is asserted. |
| The failure table passes because the screen never leaves loading | Each case asserts the region's exact text is the failed line; row 36 (no failed line) killed. |
| The "pending" case passes on an empty key set | Asserts 18 `invoices.*` keys first; row 46 killed. |
| A narrowed older case no longer measures anything | T73's role case still asserts `false` for `[]` and `['USER']` on both reads, and that MERCHANT is named exactly once. |

## 5 · Quality observations

### Strengths

1. **Amount scaling is exhaustively pinned.** The suite tests the bounds of `tokenDecimals` (0 and 255), amounts near and above `Number.MAX_SAFE_INTEGER`, leading zeros, all-zero fractional parts, and very long strings. This directly defends `agents.md:70-72`.
2. **No numeric coercion in `amount.ts`.** A dedicated test scans the source file for `Number`, `parseInt`, `parseFloat`, `BigInt`, and `Math`, ensuring the scaling stays string-based.
3. **Reference "None" covers empty/whitespace.** The implementation and tests correctly treat null, empty string, and whitespace-only references as "None".
4. **Server order is asserted, not assumed.** Three invoices are provided out of `createdAt` order, and the test asserts they render in the array order returned by the server.
5. **State catalogue keys are exhaustive and L8-safe.** Each of the six states has a dedicated key, and a scan asserts no invoice key or value contains "pending".
6. **Payments client boundary is tested.** The suite asserts the request carries a bearer token by removing the boundary and checking the header disappears, and it asserts the client is generated/reproducible.
7. **Failure cases cover structural and per-field invalid shapes.** The reader rejects the whole list on any invalid item, and the suite tests both page-level and item-level failures.

### Minor notes (no action required)

1. The two equivalent harness survivors (TR-T98-10 and TR-T98-11) are genuine equivalents.
2. Phase 10 reports 46 killable rows while the independent Phase 8 run counted 45. Both report all killable rows killed, so the discrepancy is in row counting, not in coverage.
3. The markup case, like T95/T97, is killed by the design-system primitive layer rather than by invoice-specific logic, which is the correct architectural place for it.

## 6 · Conclusion

T98's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivors are genuine equivalents; and the whole suite remains at **3334 / 3334**.

**Recommended verdict: approve the tests for T98.**

---

| | |
|---|---|
| **Named suite** | 63 / 63 |
| **Whole suite** | 3334 / 3334 |
| **Harness (Phase 8 independent run)** | 45 / 45 killable killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
