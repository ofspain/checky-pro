<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T105 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T105 — Forward path order (`tasks.md:202`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: showing the forward path without claiming unobserved transitions

T105 adds a payments section to the invoice detail screen that shows each payment's current state and its position on the fixed forward path `CREATED → WATCHING → SEEN → CONFIRMING → FINALIZED → ATTESTED`. The hardest decision is how to mark progress: the SPA must not imply a payment passed through states the server did not attest (L8). This touches data validation, rendering semantics, catalogue keys, and accessibility.

---

## 2 · Findings

### 2.1 · OQ-T105-1 (path marking) is the make-or-break owner decision

**Issue:** The brief offers three ways to mark the path and proposes option (a) (mark only the current step). The choice directly determines whether L8 is satisfied and whether the per-state timestamps need to be read or shown.

**Severity:** High — affects truthfulness, scope, and test design.

**Evidence:**
- OQ-T105-1: options (a), (b), (c); proposed (a).
- AC3: "the current state is marked; no state is marked as having occurred that the payment does not attest."
- `agents.md:73-76`: the state machine is shown truthfully, with reorg reversals and HELD possible.
- Measured in 00 §5: option (c) would mark WATCHING and CONFIRMING as done for a `SEEN → FINALIZED` payment, contradicting L8.

**Recommended brief amendment:**
> Adopt option (a) as a locked decision: only the payment's exact `state` value is marked on the path; all other forward states are shown plain. Do not read or display per-state timestamps for path marking. Record that option (b) is rejected because CREATED and WATCHING have no timestamps, and option (c) is rejected because it over-claims progress.

---

### 2.2 · Payment states must be validated separately from invoice states

**Issue:** `InvoicesScreen.tsx` already exports an `isState` guard, but it checks invoice states (`OPEN`, `PAID`, etc.). Payment states are a different enum (`CREATED`, `WATCHING`, `SEEN`, `CONFIRMING`, `FINALIZED`, `ATTESTED`, `HELD`). Reusing the invoice guard would silently misclassify payments.

**Severity:** High — correctness risk.

**Evidence:**
- `InvoiceDetailScreen.tsx` currently imports `isState, STATE_KEYS, type InvoiceState` from `InvoicesScreen`.
- `agents.md:73-76`: payment state machine has seven states, distinct from invoice states.
- Brief "Files to Create": possibly a `PaymentState` view module under `features/invoices/`.

**Recommended brief amendment:**
> Add a new `features/invoices/paymentState.ts` module (or inline types in `InvoiceDetailScreen.tsx`) that defines:
> - `const PAYMENT_STATES = ['CREATED', 'WATCHING', 'SEEN', 'CONFIRMING', 'FINALIZED', 'ATTESTED', 'HELD'] as const;`
> - `type PaymentState = (typeof PAYMENT_STATES)[number];`
> - `function isPaymentState(value: unknown): value is PaymentState;`
> - `const PAYMENT_STATE_KEYS: Record<PaymentState, string>` for catalogue lookup.
> Do not reuse `InvoiceState` for payments.

---

### 2.3 · `readPayments` must read `state`; `paymentUuid` is kept but not shown yet

**Issue:** The brief says `readPayments` keeps `paymentUuid` and `state`. `paymentUuid` is not rendered in T105, but it must survive the reader so later tasks (receipts, reorg, held) do not need to re-extend the reader. The per-state timestamps are in `PaymentResponse` but are not used under option (a).

**Severity:** Medium — forward-compatibility.

**Evidence:**
- Brief "Dependencies": `PaymentResponse` (`state`, `paymentUuid`, the per-state timestamps).
- Brief "Files to Modify": `readPayments` keeps `paymentUuid` and `state`.
- Brief "Out": receipts (R33-R34), reorg reversals (T106-T107), HELD (T108-T109, T111).

**Recommended brief amendment:**
> Define the T105 `Payment` reader shape as `{ paymentUuid: string; state: PaymentState; amount: string | null; tokenDecimals: number; amountDiscrepancy: 'UNDERPAID' | 'OVERPAID' | null; }`. Validate `paymentUuid` as a non-empty string and `state` with `isPaymentState`. Reject the whole payment (return `null` for the list) if either is missing or malformed. Do not read per-state timestamps in T105.

---

### 2.4 · HELD and unknown states: "without a forward-path position" is ambiguous

**Issue:** AC5 says HELD or non-forward states are "shown without a forward-path position." This could mean (i) render the state name but no path at all, or (ii) render the full path with no step marked. Option (ii) would show a positionless payment as if it were on a path it may not be following, which is misleading for HELD.

**Severity:** Medium — UX/test clarity.

**Evidence:**
- AC5: "A payment whose `state` is HELD or not one of the six is shown without a forward-path position. HELD's own rendering is T108's."
- `agents.md:74-75`: HELD may be entered from any state and is never labelled "pending".
- Out of scope: HELD rendering is T108-T109, T111.

**Recommended brief amendment:**
> Define "without a forward-path position" as: the payment renders its current state name, but does not render the six-step forward path. For HELD, only the state name is shown; the full HELD rendering is T108+. For an unknown state, show the raw server state name (or a generic label) without the path.

---

### 2.5 · FINALIZED wording must not collide with a generic "pending" label

**Issue:** `agents.md:75` requires `FINALIZED` to read "finalized, receipt pending". HELD must never be labelled "pending". The catalogue keys must make this distinction explicit so a translator does not accidentally reuse wording.

**Severity:** Medium — copy/localisation and locked-rule compliance.

**Evidence:**
- `agents.md:75`: "`FINALIZED` is shown as 'finalized, receipt pending'. `HELD` is never labelled 'pending'."
- AC4: "`agents.md:75`: FINALIZED reads 'finalized, receipt pending'."

**Recommended brief amendment:**
> Add catalogue keys under a `paymentState` group:
> | State | Catalogue key | English value |
> |---|---|---|
> | CREATED | `paymentState.created` | `Created` |
> | WATCHING | `paymentState.watching` | `Watching` |
> | SEEN | `paymentState.seen` | `Seen` |
> | CONFIRMING | `paymentState.confirming` | `Confirming` |
> | FINALIZED | `paymentState.finalized` | `finalized, receipt pending` |
> | ATTESTED | `paymentState.attested` | `Attested` |
> | HELD | `paymentState.held` | `Held` |
> Pin the FINALIZED string verbatim in a frozen-copy test.

---

### 2.6 · The path should be an ordered list with `aria-current="step"`

**Issue:** The path is a sequence of six steps with one current step. A plain row of text fails accessibility; screen-reader users need to know which step is current and that the steps are ordered.

**Severity:** Medium — accessibility (agents.md / L11).

**Evidence:**
- AC2: "the six forward states render in exactly the order above."
- AC3: "the current state is marked."
- `agents.md:94-97`: every screen is keyboard-operable and announces async results; states should be perceivable.

**Recommended brief amendment:**
> Render the forward path as a `<ol>` (or design-system ordered list primitive) with one `<li>` per state. The current state's `<li>` carries `aria-current="step"` and a visible marker. Non-current steps are plain. This satisfies order, current-position, and screen-reader announcements without extra live-region text.

---

### 2.7 · Test cases must cover HELD, unknown state, and malformed payment

**Issue:** The required tests mention live SEEN/ATTESTED and a case for each forward state. They do not explicitly require HELD, an unknown state, or a payment whose shape is unreadable. AC5 and the "drop the payment" constraint need coverage.

**Severity:** Medium — test completeness.

**Evidence:**
- "Required Tests": `paymentForwardPathRendersInOrder` on live SEEN and ATTESTED bodies plus a case for each forward state.
- AC5: HELD or non-six state shown without path position.
- Constraint: "A shape the reader cannot read drops the payment (T100's pattern), not the screen."

**Recommended brief amendment:**
> Add test cases:
> - One HELD payment: state name shown, no forward path.
> - One unknown state (e.g., `"PENDING"`): state name shown, no forward path.
> - One malformed payment entry (missing `state`): the entry is dropped, other payments still render.
> - Boundaries from 01 (e.g., empty payments array, payments read failed).

---

### 2.8 · The payments-read failure path must stay unchanged from T100

**Issue:** T100 established that a failed payments read shows `invoice.paymentsFailed` while still showing the invoice. T105 must not change this line or add a retry.

**Severity:** Low — regression risk.

**Evidence:**
- Constraint: "The payments read failing keeps T100's line."
- `InvoiceDetailScreen.tsx` already renders `{invoice && paymentsRead.kind === 'failed' ? <Text>{t('invoice.paymentsFailed')}</Text> : null}`.

**Recommended brief amendment:**
> Confirm T105 adds no new failure text for the payments read; the existing `invoice.paymentsFailed` line remains the only one. A failed payments read must not block the invoice details or the rest of the payments section.

---

### 2.9 · No second request means the section consumes existing `paymentsRead`

**Issue:** The constraint says "No second payments request." T105 must render from the `GET /api/v1/invoices/{uuid}/payments` call already made by `InvoiceDetailScreen`. This is already the design, but the brief should make it explicit.

**Severity:** Low — scope guard.

**Evidence:**
- Constraint: "No second payments request."
- Brief "Inputs": "`GET /api/v1/invoices/{uuid}/payments`, already read by the detail screen (one read; no second request)."

**Recommended brief amendment:**
> State explicitly: T105 does not add a new API call. The payment path section is rendered from the existing `paymentsRead` state in `InvoiceDetailScreen`.

---

### 2.10 · `amountDiscrepancy` should not be confused with payment `state`

**Issue:** T100/T101 use `amountDiscrepancy` to show UNDERPAID/OVERPAID invoice shortfalls. This is independent of the payment's verification `state`. A payment can be `SEEN` and still be marked `UNDERPAID`, or `ATTESTED` and `OVERPAID`. The brief should keep these two concepts separate.

**Severity:** Low — conceptual clarity.

**Evidence:**
- `InvoiceDetailScreen.tsx`: `discrepancyOf` uses `payment.amountDiscrepancy` to compute invoice shortfall.
- AC1: "every payment is shown with its server `state` by name."

**Recommended brief amendment:**
> Clarify that `amountDiscrepancy` is used only for invoice-level UNDERPAID/OVERPAID math (T100/T101) and is unrelated to the forward-path state display.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T105-1 | How the path marks progress | Owner decision at Phase 4; proposed option (a). |
| OQ-T105-2 | Whether HELD/unknown states show the path unmarked or no path at all | Needs owner/tester confirmation. |
| OQ-T105-3 | Exact catalogue key names for payment states | Stylistic; should be pinned before freeze. |
| FU-T105-1 | Backend: CONFIRMING never entered; confirmations frozen; amount `"0"` before finality | Backend follow-up, not a blocker. |

---

## 4 · Conclusion

T105 is conceptually smaller than T104 but carries a strong truthfulness requirement: the UI must show exactly where the payment is without implying states it has not reached. The brief is sound if it locks option (a) for path marking, separates payment-state validation from invoice-state validation, and clarifies HELD/unknown rendering. Once OQ-T105-1 is resolved and the rendering/accessibility approach is explicit, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until OQ-T105-1 is owner-resolved and findings 2.2 (separate payment-state validation), 2.4 (HELD/unknown rendering), and 2.6 (accessible path markup) are clarified. Findings 2.3, 2.5, and 2.7–2.10 are lower priority but should be folded in if accepted.
