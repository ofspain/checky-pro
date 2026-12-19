<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T105 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T105-1 is owner-resolved and 2.2, 2.4, 2.6 are clarified" |
| **Owner items** | **OQ-T105-1** (how the path marks progress) is frozen as proposed, option **(a)**, and is **open to override**. It was put to the owner with all three options when Phases 0-2 were reported; the reply was "kimi done", with no override. OQ-T105-2 and OQ-T105-3 are decided below (D4, D5). OQ-T104-1, OQ-T104-2 and OQ-T98-7 are still open |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | lock option (a) | **Accepted** (D2) |
| 2.2 | a separate payment-state guard | **Accepted, measured:** `InvoiceDetailScreen.tsx:10` imports the INVOICE `isState`/`STATE_KEYS` from `InvoicesScreen` (D1) |
| 2.3 | the reader fails the whole list on a malformed payment | **Accepted, and it corrects my brief.** 02's constraint said a bad shape "drops the payment (T100's pattern)". T100's `readPayments` (`InvoiceDetailScreen.tsx:48-60`) actually returns `null` for the whole list on any bad item, and the screen shows `invoice.paymentsFailed`. The pattern holds (D1) |
| 2.4 | HELD/unknown: no path; an unknown state shows the raw server name | **Half accepted.** HELD shows its state line and no path (D4). An unknown state is **refused by the reader**, as every other unreadable field is (D1). Showing a raw server value is never done in this bundle |
| 2.5 | keys; FINALIZED pinned verbatim | **Accepted, amended:** the STEP labels are plain names; only the payment's STATE line for FINALIZED reads "Finalized, receipt pending" (D5). Otherwise the FINALIZED step would say "receipt pending" on a payment that is only SEEN |
| 2.6 | `<ol>` with `aria-current="step"` | **Accepted.** There is no ordered-list primitive, so one is added: `StepList` (D3) |
| 2.7 | HELD, unknown, malformed and boundary cases | **Accepted** (D7) |
| 2.8 | the payments-failed line is unchanged | **Accepted** (D6) |
| 2.9 | no second request | **Accepted** (D6) |
| 2.10 | `amountDiscrepancy` is separate from `state` | **Accepted.** The shortfall code is unchanged (D6) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **Reader.** `features/invoices/paymentState.ts`: `PAYMENT_STATES` (the contract's seven), `FORWARD_PATH` (the six, in `agents.md:73` order), `isPaymentState`. `readPayments` now also requires `paymentUuid` (a string) and `state` (`isPaymentState`), else the whole read fails, as today |
| D2 | **Marking (OQ-T105-1, option a).** On the path, only the step equal to the payment's `state` is marked: `aria-current="step"` plus a visible weight. No other step is marked; no timestamp is read |
| D3 | **`StepList` primitive**, the 26th: an `<ol aria-label>` whose children are `<li>`s, with `current` (an index or null) putting `aria-current="step"` and `font-semibold` on that item. Two elements, like `EntryList` |
| D4 | **Section.** Under the invoice's fields, when payments are loaded and non-empty: an `EntryList` labelled "Payments" (`invoice.paymentsLabel`). Each entry holds a `FieldList` with one item, "Status" (`invoice.paymentStateLabel`), reading the state word. For a forward state it is followed by the `StepList` labelled "Verification steps" (`invoice.paymentStepsLabel`) over the six names. HELD shows the status line only (no path; T108 owns the rest). Zero payments render nothing new |
| D5 | **Copy**, `paymentState.*`. Step names: `created` "Created", `watching` "Watching", `seen` "Seen", `confirming` "Confirming", `finalized` "Finalized", `attested` "Attested". Status words: the same, except `finalizedStatus` "Finalized, receipt pending" and `held` "On hold". "pending" appears only in `finalizedStatus` |
| D6 | **Unchanged:** the one payments read, the `invoice.paymentsFailed` line, the shortfall and excess (T100/T101) and every invoice field |
| D7 | **Tests:** `features/invoices/paymentForwardPathRendersInOrder.test.tsx` on live SEEN, FINALIZED and ATTESTED bodies, re-captured. Cases: each of the six forward states (the path order, exactly one current step, the status word); HELD (a status line, no path); an unknown state and a missing `paymentUuid` (the read fails and the line shows); two payments in server order; no payments; the frozen copy |

## 3 · Carried

FU-T105-1 (backend): CONFIRMING never entered; `confirmations` frozen; `amount` `"0"` before finality.
