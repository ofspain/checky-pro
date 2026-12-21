<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T128 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T128 — History is merchant-scoped (`tasks.md:238`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/merchantSeesOnlyOwnHistory.test.tsx` | **18 / 18 passed** |
| `vitest run` (key invoice list suites) | **233 / 233 passed** |
| `vitest run` (all suites) | **110 files, 3916 / 3916 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T128/artifacts/07-mutation-harness.py` | **13 / 13 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3916 / 3916**. The harness baseline is also 3916.

## 2 · What the implementation does

T128 adds a client-side owner check to the invoice list so that only the signed-in merchant's rows are shown.

### Production changes

- **`frontend/src/auth/roles.ts`**:
  - Refactored token decoding into a private `currentClaims()` helper.
  - Added `currentSubject(): string | null` that reads the access token's `sub` claim, with the same display-only, no-signature-check, no-caching policy as `currentRoles()`.
  - Updated the T30 token-decoder guard comment to record that `auth/roles.ts` is now permitted to read `sub` for T128.
- **`frontend/src/features/invoices/InvoicesScreen.tsx`**:
  - Imported `currentSubject` from `auth/roles.ts`.
  - Changed `readInvoices(data, owner)` to accept an expected owner.
  - Added `merchantAccountUuid` to the destructured row fields and required `merchantAccountUuid === owner` before accepting any row.
  - Calls `readInvoices(data, currentSubject())` inside the response callback, so the subject is read when the response lands.

### Test changes from earlier tasks

- Updated fixtures in the invoice list suites so that each row's `merchantAccountUuid` matches the test token's `sub`. The harness shows these suites are reached by the order and token-trust rows:
  - `invoiceListShowsStatesAndDecimalStringAmounts.test.tsx`
  - `invoiceAmountRenderedAsDecimalStringOnly.test.tsx`
  - `invoiceDetailOpensFromList.test.tsx`
  - `expiredInvoiceShownAsExpired.test.tsx`
  - `underpaymentDiscrepancyShown.test.tsx`
- Updated the T30 guard in `emailVerifiedClaimIsNotAccountState.test.tsx` to permit `auth/roles.ts` to read `sub` for T128.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Own rows show in server order | 1 | Strong. Three rows asserted in server order. |
| AC2 | Foreign/missing/malformed owner fails whole read; merchant ids not shown | 8 | Very strong. Covers another merchant, missing, null, empty, numeric, array, padded owner; alone, first, last; and asserts ids never appear in DOM. |
| AC3 | Token `sub` unreadable lists nothing | 5 | Strong. Missing, null, empty, blank, number `sub`; with matching row and empty list. |
| AC4 | Second merchant in same tab sees only own list; held response with swapped token refuses; same merchant renewal is fine | 3 | Strong. Re-mount, held read with token swap, same-merchant token refresh. |
| AC5 | `tasks.md` record | 1 | Structural check. |

**Total: 18 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **13 / 13 regressions killed** (12 own, 1 inherited through T30's token-decoder guard).
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Owner check present | TR-T128-1, 2 | All killed |
| Strict equality / no type coercion | TR-T128-3, 8, 9 | All killed |
| Every row checked | TR-T128-4, 5 | All killed |
| No owner → no list | TR-T128-6 | Killed |
| Owner read at response time | TR-T128-7, 13, 14 | All killed |
| Token trusted, not first row | TR-T128-10 | Killed |
| Decoder guard | TR-T128-11 | Inherited, killed |
| Server order preserved | TR-T128-12 | Killed |

### 4.3 Notable rows

- **TR-T128-7 / TR-T128-13 / TR-T128-14 (timing):** killed by the held-response cases that swap the token before the list response lands.
- **TR-T128-10 (first row trusted instead of token):** killed by both the new suite and the updated list suites.
- **TR-T128-11 (decoder guard):** inherited from T30; `auth/roles.ts` is now permitted to read `sub`, and the guard asserts no other identity claim is read.
- **TR-T128-12 (order):** killed across all list suites, including the updated fixtures.

## 5 · Notable implementation strengths

1. **Single shared token decoder.** `currentClaims()` is reused by `currentRoles()` and `currentSubject()`, avoiding a second decoder.
2. **Display-only, no signature check.** The implementation follows the same rationale as `currentRoles()`: the SPA has no key, and the server re-authorizes every call.
3. **`sub` read per call, never held.** `currentSubject()` reads `accessToken.current()` each time, so a renewal is reflected on the next read.
4. **Subject read at response time.** `InvoicesScreen` calls `currentSubject()` inside the response callback, not at render or mount, satisfying the mid-read renewal constraint.
5. **Whole-read failure on any bad row.** One foreign or malformed owner fails the entire list, matching option (a) and preventing masking of server faults.
6. **No merchant id in request.** The `GET /api/v1/invoices` call is unchanged; scoping is server-side plus client-side verification.
7. **Merchant UUIDs hidden.** The test asserts the DOM never contains either merchant UUID, whether rows are shown or refused.
8. **Fixtures updated consistently.** List suites now use a merchant UUID that matches the token's `sub`, preserving all existing assertions.
9. **Guard exception is narrow.** The T30 guard permits `sub` only in `auth/roles.ts` and only for comparing invoice row ownership.
10. **Held-response timing cases.** AC4 covers both a token swap to another merchant and a same-merchant renewal while a read is in flight.

## 6 · Deviations and notes

### 6.1 · T30 guard exception

T30 originally forbade reading `sub` from the access token. The owner approved one exception for T128: `auth/roles.ts` may read `sub` via `currentSubject()`, and only the invoice list may consume it. The independent harness confirms this exception is in place (TR-T128-11) and that no other forbidden claim is read.

### 6.2 · No other deviations

No deviations from the frozen brief were observed.

## 7 · Conclusion

T128 correctly implements the client-side merchant-scoping check. The invoice list now fails the whole read if any row does not belong to the signed-in merchant, the token's `sub` is read through the existing decoder at response time, and existing list fixtures were updated to keep all pins tight. The mutation harness killed every regression, and the whole suite remains green.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 18 / 18 |
| **Whole suite** | 3916 / 3916 |
| **Harness (independent run)** | 13 / 13 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
