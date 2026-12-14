<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T100 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T100 — Underpayment discrepancy (`tasks.md:195`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/underpaymentDiscrepancyShown.test.tsx` | **89 / 89 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3449 / 3449 passed**, 84 files |

The whole-suite count remains **3449 / 3449**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `underpaymentDiscrepancyShown.test.tsx`:

- **89 vitest tests** across **5 ACs**.
- **40 mutation-harness rows**: 1 canary, 36 killable, 3 equivalent survivors.
- Phase 8 harness result: **36 / 36 killable killed**, canary killed, 0 broken, 1 formal disagreement on TR-T100-35 (reclassified as equivalent by Phase 7/10).
- Phase 10 reports **36 / 36 killed own**, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | `/app/invoices/:id` for MERCHANT; both endpoints read; heading focused; non-MERCHANT home | 12 | Strong. Tests all role combinations; asserts exact parallel reads; route constant pinned. |
| AC2 | Invoice fields: Reference, State, Amount, Token, Chain, Pay to, Created, Expires | 18 | Strong. All fields rendered; Reference/None handling; Timestamp for dates; markup escaped. |
| AC3 | Underpaid shows Paid and Short by; strict conditions | 24 | Strong. Exactly one UNDERPAID payment with amount < invoice and matching decimals; null/0/2+ payments, mismatching decimals, payment >= invoice all hide shortfall; BigInt exactness. |
| AC4 | Malformed ID local; 404 not-found; other failures could-not-load; payments failure isolated; 401 boundary | 20 | Strong. Seven malformed UUID shapes; 404 after server round-trip; 403/500/transport/202/invalid body; payments failure keeps invoice visible. |
| AC5 | No markup; no key leaks; AMOUNT_MODULES updated; `tasks.md` | 15 | Strong. Markup escaped; key-leak scan across all states; amount-module allowlist updated with reasons; source scan for literal paths. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The no-shortfall cases pass because nothing rendered | Each asserts State and Amount first, and an empty live region. |
| `not.toContain(SHORT)` over an empty label set | `labels()` reads the one field list, and each case asserts a value from it first. Row 1 (canary) and rows 2-9 show the same set holds Short by when it should. |
| "Nothing is sent" passes because the route never mounted | Each asserts heading and not-found line first; row 11 (send every id) kills all seven malformed-ID cases. |
| The space cases never reach the trim check | Measured: react-router decodes `%20` to a space; row 10 kills both. |
| The 404 case passes on any failure | Row 12 (404 → failed) kills it, and row 29 (any refusal → not-found) kills 403 and 500. |
| The payments-failure cases pass because the invoice failed too | Each asserts Amount and State rendered; row 13 (payments failure fails the screen) kills them. |
| The exact cases pass with a float | Rows 4 and 23; values recomputed in Python `Decimal`. |
| The 401 case | Asserts where the screen goes; rows 24 and 39 show the early returns are equivalent. |

## 5 · Quality observations

### Strengths

1. **No-shortfall cases are anchored.** Every case that omits the shortfall first asserts that the invoice itself rendered, preventing vacuous passes on an empty screen.
2. **Malformed-ID coverage is thorough.** Seven shapes (non-UUID, number, missing group, version nibble 0, trailing char, leading/trailing space, `%20` decoded space) all assert no request is sent.
3. **Payments failure is isolated from invoice failure.** Tests verify the invoice renders while only the discrepancy section is absent after a payments read failure.
4. **Shortfall conditions are strictly tested.** The suite covers null amount, zero payments, two payments, payment decimals mismatch, and payment amount >= invoice amount.
5. **BigInt exactness is defended.** The Paid and Short by amounts are asserted against values computed in Python `Decimal`, independent of JS floating point.
6. **Amount-module allowlist is enforced.** `AMOUNT_MODULES` gains `InvoiceDetailScreen.tsx` and `amount.ts` with reasons, preventing silent shrinkage.
7. **Literal path usage is scanned.** The suite asserts the screen calls `createPaymentsApi` with literal paths and `params.path`, satisfying L6.

### Minor notes (no action required)

1. The three equivalent survivors (TR-T100-24, 35, 39) are all correctly classified. Phase 8 recorded a formal disagreement on TR-T100-35 because the harness file expected "own", but Phase 7/10 reclassified it as equivalent.
2. The 401 cases document boundary behaviour rather than kill production mutants, which is the correct approach for session-boundary-owned failures.
3. No suite change was needed in Phase 10; the existing 89 cases cover all ACs.

## 6 · Conclusion

T100's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivors are genuine equivalents; and the whole suite remains at **3449 / 3449**.

**Recommended verdict: approve the tests for T100.**

---

| | |
|---|---|
| **Named suite** | 89 / 89 |
| **Whole suite** | 3449 / 3449 |
| **Harness (Phase 10 reported)** | 36 / 36 killable killed, 3 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
