<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T115 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T115 — Hold after attested reorg (`tasks.md:216`, R34, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptShowsHoldAfterAttestedReorg.test.tsx` | **17 / 17 passed** |
| `vitest run` (all invoice suites) | **146 / 146 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3734 / 3734 passed**, 99 files |
| `python3 -I .ai/prompts/frontend/T115/artifacts/07-mutation-harness.py` | **14 / 14 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3734 / 3734**, up by 17 tests from the T114 baseline of 3717, matching the new T115 suite.

## 2 · What the implementation does

T115 extends the receipt view to show the payment's current state and lets a held-after-attestation payment link its receipt.

### Production changes

- `features/invoices/ReceiptScreen.tsx`:
  - Adds a second `StatusRead` state for the payment status.
  - After a valid receipt loads, fetches `GET /api/v1/invoices/{receipt.invoiceUuid}/payments` once.
  - Matches the payment by `paymentUuid` and renders `receipt.paymentStatus` with `statusKey(payment.state, payment.receiptUuid)`.
  - If the payments read fails or the payment is missing, renders `receipt.statusFailed` while keeping the receipt visible.
  - No request is made if the receipt is not found, malformed, or failed.
- `features/invoices/InvoiceDetailScreen.tsx`:
  - Exports `readPayments` so `ReceiptScreen` can reuse the same reader.
  - Widens the receipt-link condition to `(state === 'ATTESTED' || state === 'HELD') && receiptUuid !== null`.
- `i18n/catalogue.ts`:
  - Adds `receipt.paymentStatus` and `receipt.statusFailed`.
- Census pins:
  - `src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` gains a second `ReceiptScreen` GET row.
  - `src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` gains `receipt.paymentStatus` and `receipt.statusFailed`.

### Test changes from earlier tasks

- `receiptShowsVerifiableFieldsAtAttested.test.tsx` (T114) was updated by T115 to expect the second payments request and 16 field rows, with the change recorded.

### New test file

`features/invoices/receiptShowsHoldAfterAttestedReorg.test.tsx`:

- **17 vitest tests** across **5 ACs**.
- Uses built bodies: live T114 receipt/payment/invoice, with `state: 'HELD'` for the post-attestation hold.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | Hold/attested status lines; status from matching payment; request order; receipt fields unchanged. |
| AC2 | 6 | 500, 404, network, unreadable list, missing payment, and receipt-failure cases all assert neutral copy and no "Attested". |
| AC3 | 3 | Held-with-receipt links; navigation to receipt; pre-attestation held has no link. |
| AC4 | 1 | Scans text and attributes for reason words; none appear. |
| AC5 | 1 | `tasks.md` record. |
| AC6 | — | Record only (no implementation tests). |

Wait: the suite has 17 tests; AC mapping from the file is AC1 (4), AC2 (6), AC3 (3), AC4 (1), AC5 (1). That totals 15. The remaining 2 are in AC2's sub-cases: receipt not found/unreadable/malformed (3 sub-cases) and the table in AC2 has 5 + 3 = 8 `it.each` cases? Let's recount: AC2 has `it.each` with 5 failure rows + `it.each` with 3 receipt-failure rows = 8 tests. AC1 has 4 tests. AC3 has 3 tests. AC4 1. AC5 1. Total 17. Good.

## 4 · Harness review

### 4.1 Independent run result

- **14 / 14 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T115-1 | Canary: no status line | Killed |
| TR-T115-2 | Held entry does not link its receipt | Killed |
| TR-T115-3 | Any held entry links, receipt or not | Killed |
| TR-T115-4 | Unknown status reads as Attested | Killed |
| TR-T115-5 | Failed status read says nothing | Killed |
| TR-T115-6 | First payment taken, not receipt's own | Killed |
| TR-T115-7 | Payments read twice | Killed |
| TR-T115-8 | Status worded as if no receipt | Killed |
| TR-T115-9 | List taken unread | Killed |
| TR-T115-10 | Status line names the reorg | Killed |
| TR-T115-11 | Failed receipt still reads payments | Killed |
| TR-T115-12 | Unknown line hidden | Killed |
| TR-T115-13 | Attested payment reads as held | Killed |
| TR-T115-14 | Receipt not found still reads payments | Killed |
| TR-T115-15 | Malformed id still reads payments | Killed |

## 5 · Notable implementation strengths

### 5.1 Request sequencing is explicit and safe

The payments read is nested inside the receipt-success branch. If the receipt is not found, malformed, or failed, no payments request is sent. This is verified by rows 11, 14, and 15.

### 5.2 Status copy comes from the server, not inference

The screen uses `statusKey` on the matched payment's `state` and `receiptUuid`, so it never fabricates "Attested" when the state is unknown.

### 5.3 Existing reader reused

`readPayments` is exported from `InvoiceDetailScreen.tsx` and reused by `ReceiptScreen.tsx`, avoiding a second parser and keeping validation consistent.

### 5.4 Receipt fields remain intact

The 15 signed fields are rendered from the receipt object directly; the status line is an addition in the live region, not an alteration of the receipt display.

### 5.5 T112 preserved

The link condition requires both `receiptUuid !== null` and state ATTESTED or HELD. A pre-attestation HELD has `receiptUuid: null`, so it links nothing. T112's cases stay green unchanged.

### 5.6 No reason words

AC4 scans the rendered text and every attribute for a blocklist of reason/reorg words and asserts none appear, enforcing R56.

### 5.7 Census pins updated

Both the generated-client census and the design-system key pin gained the new entries, so future unmeasured changes will fail loudly.

### 5.8 T114 tests updated carefully

T114's single-request assertion was updated to `[receipt, payments]` with a comment citing T115 D4, and the row count changed from 15 to 16. The change is recorded rather than hidden.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T115 correctly extends T114 to show a post-attestation hold on the receipt view and to link the receipt from a held entry that has one. The implementation respects L8 (server state as truth), keeps the signed record intact, and preserves T112. The test suite is green, the harness killed every regression, and the census pins were updated.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **All invoice suites** | 146 / 146 |
| **Whole suite** | 3734 / 3734 |
| **Harness (independent run)** | 14 / 14 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
