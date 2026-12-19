<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T105 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T105): each payment shows its verification steps in order, the current one marked (R32, L8)
```

## Commit message

```
The invoice detail now lists its payments. Each shows its status by name
and, unless held, the forward path CREATED, WATCHING, SEEN, CONFIRMING,
FINALIZED, ATTESTED as an ordered list (StepList, a new primitive) with only
the payment's current step marked (aria-current="step"). Nothing before it
is marked as passed: measured, real payments skip WATCHING and CONFIRMING.
FINALIZED reads "Finalized, receipt pending"; HELD reads "On hold" with no
path. A payment the reader cannot read fails the payments read, as before.
```

## Files

| Production | Tests |
|---|---|
| `app/ui/StepList.tsx` (new), `app/ui/index.ts` | `features/invoices/paymentForwardPathRendersInOrder.test.tsx` (new, 22) |
| `features/invoices/paymentState.ts` (new), `InvoiceDetailScreen.tsx` | `underpayment`/`overpaymentDiscrepancyShown` (`main > dl`); design-system and text-pin suites |
| `i18n/catalogue.ts` | |

## Verification

- `tsc` 0, and `oxlint` 0.
- Whole suite: **3610/3610**.
- Harness: 23 rows, 22/22 killed, no survivors.
- Per-case coverage: **22/22**.

## Carried

- **Owner:**
  - OQ-T105-1, open to override;
  - OQ-T104-1;
  - OQ-T104-2;
  - OQ-T98-7.
- **Backend:** FU-T105-1.
