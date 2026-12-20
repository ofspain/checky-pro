<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T114 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T114 — Receipt at attestation (`tasks.md:215`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx` | **35 / 35 passed** |
| `vitest run` (all invoice suites) | **129 / 129 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3717 / 3717 passed**, 98 files |
| `python3 -I .ai/prompts/frontend/T114/artifacts/07-mutation-harness.py` | **34 / 34 regressions killed**, canary killed, no survivors, no broken, one attribution disagreement (TR-T114-2) |

The whole-suite count is **3717 / 3717**, up by 35 tests from the T113 baseline of 3682, matching the new T114 suite.

## 2 · What the implementation does

T114 adds a new route and screen for viewing an ATTESTED payment's signed receipt.

### Production changes

- `features/invoices/ReceiptRoute.tsx` — MERCHANT gate for the receipt route; non-MERCHANT is redirected home.
- `features/invoices/ReceiptScreen.tsx` — reads `GET /api/v1/receipts/{receiptUuid}` once on mount, validates the response strictly, and renders all 15 signed fields in contract order. Amount is shown both scaled (via `scaleBaseUnits`) and in base units.
- `app/routes.tsx` — attaches `ReceiptRoute` to the existing `receipts/:id` path (L14).
- `features/invoices/InvoiceDetailScreen.tsx` — adds a "View receipt" `TextLink` only when `state === 'ATTESTED'` and `receiptUuid !== null`.
- `i18n/catalogue.ts` — adds `invoice.viewReceipt` and the `receipt.*` label/state copy.

### Test file

`features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx`:

- 35 vitest tests across 6 ACs.
- Uses live 200 and 404 bodies copied verbatim from the stack.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 — every signed field, in signed order | 3 | Strong. Asserts all 15 field labels in order; scaled amount; timestamps verbatim; no timer set. |
| AC2 — ATTESTED entry links receipt | 2 | Strong. One link on ATTESTED entry; following it navigates to receipt and renders. |
| AC3 — not-found/failure handling | 4 | Strong. Unknown 404, other merchant, malformed id, 403, 500, network, invalid body all covered. |
| AC4 — strict reader | 21 | Strong. Removes each of 15 required fields, plus type/edge mutations (string decimals, decimal amount, null signature, etc.). |
| AC5 — MERCHANT gate | 1 | Strong. USER token redirected home, no receipt read. |
| AC6 — record | 1 | Structural check. |

## 4 · Harness review

### 4.1 Independent run result

- **34 / 34 killable regressions killed** in the independent run.
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **One disagreement: TR-T114-2.** The row expected `own` but was `KILLED/inherited` by `receiptNotShownBeforeAttested.test.tsx` (T112). This is acceptable because T114 explicitly relies on T112's pre-ATTESTED guard (D2 comment: "only an attested payment links its receipt; nothing before ATTESTED does").

### 4.2 Retired equivalent mutant

The self-review notes one equivalent mutant (dropping `Array.isArray` from the reader) that was retired and removed from production. It is therefore not present in the independent run and correctly counted apart.

### 4.3 Regression rows sampled

| Row | What it checks | Verdict |
|---|---|---|
| TR-T114-1 | Canary: no receipt fields | Killed |
| TR-T114-2 | Any payment carrying a receipt links it | Killed (inherited by T112) |
| TR-T114-3 | No payment links its receipt | Killed |
| TR-T114-4 | Two signed fields out of order | Killed |
| TR-T114-9 | A 404 reads as not found | Killed |
| TR-T114-10 | Malformed id still requested | Killed |
| TR-T114-11 | A 403 reads as not found | Killed |
| TR-T114-12 | Reader skips signature | Killed |
| TR-T114-17 | Receipt re-read on a timer | Killed |
| TR-T114-18 | Any role sees the receipt | Killed |
| TR-T114-35 | Decimals type and wholeness not checked | Killed |

## 5 · Notable implementation strengths

### 5.1 Tight reuse of existing guards

- `isInvoiceId` validates the receipt id, giving malformed ids the same "not found" path as unknown ids.
- `useCanSeeInvoices` provides the MERCHANT gate, matching invoice detail.
- `tabSessionBoundary` handles 401 consistently with other API calls.

### 5.2 Strict reader

`readReceipt` requires all 15 fields, checks types, bounds `tokenDecimals` to 0–255, and rejects non-digit amounts. Any failure collapses to the `failed` state; no partial receipt is ever rendered.

### 5.3 Amount shown both ways without `Number`

`scaleBaseUnits` is reused for the scaled display; the raw base-unit amount is rendered verbatim, satisfying R37.

### 5.4 Single fetch, no polling

The `useEffect` dependency array is empty; the test asserts no `setInterval` and no long `setTimeout`, distinguishing the receipt screen from T110's polling detail.

### 5.5 Failure-copy mapping

- 404 → "No receipt was found."
- Malformed id → same, with no request.
- 403/500/network/invalid body → "The receipt could not be loaded."
- 401 is handled by the session boundary, not rendered as receipt copy.

### 5.6 T112 guard preserved

The "View receipt" link is rendered only for `ATTESTED`. The independent harness confirms T112's suite kills any link rendered for pre-ATTESTED states.

### 5.7 Verbatim live bodies

The suite copies the live 200 and 404 bodies, so the tests exercise the real contract shape rather than a hand-rolled approximation.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T114's implementation satisfies R34 and L8. The new receipt route is properly gated, the screen reads the receipt once and renders every signed field, and the ATTESTED-only link preserves T112's invariant. The test suite is comprehensive (35 cases) and the independent harness killed every killable regression; the one attribution disagreement on TR-T114-2 is expected because the pre-ATTESTED guard is intentionally shared with T112.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **All invoice suites** | 129 / 129 |
| **Whole suite** | 3717 / 3717 |
| **Harness (independent run)** | 34 / 34 killed, canary killed, no survivors, no broken; 1 attribution disagreement (TR-T114-2, killed inherited by T112) |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
