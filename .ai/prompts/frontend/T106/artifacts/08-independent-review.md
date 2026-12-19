<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T106 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T106 — Reorg CONFIRMING to SEEN (`tasks.md:203`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` | **13 / 13 passed** |
| `vitest run src/features/invoices/paymentForwardPathRendersInOrder.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3623 / 3623 passed**, 90 files |
| `python3 -I .ai/prompts/frontend/T106/artifacts/07-mutation-harness.py` | **13 / 13 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3623 / 3623**, up by 13 tests from the T105 baseline of 3610, matching the new T106 suite.

## 2 · What the implementation does

### 2.1 `InvoiceDetailScreen.tsx`

- Extends the `Payment` type with `reorgedAt: string | null`.
- `readPayments` destructures `reorgedAt` and allows `undefined` (treated as null) or `null` or `string`; any other type fails the whole read.
- Passes `reorgedAt` to `PaymentEntry`.

### 2.2 `PaymentEntry`

- Now accepts `{ state, reorgedAt }`.
- When `reorgedAt` is non-null, renders an additional `FieldListItem` with label `invoice.movedBackLabel` and a `Timestamp` for the value.
- The forward path and current-step marking are unchanged from T105.

### 2.3 Catalogue

- Adds `invoice.movedBackLabel: 'Moved back by a chain reorganisation'`.

### 2.4 Test suite

- `stateMachineShowsReorgReversalsTruthfully.test.tsx` with 13 tests.
- Uses a live SEEN → WATCHING body and a synthetic CONFIRMING → SEEN body (labelled as built from code due to FU-T105-1).
- Tests forward-again (ATTESTED with `reorgedAt`) and HELD cases.

## 3 · Test manifest

The named suite contains **13 vitest tests** across **4 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | CONFIRMING → SEEN and SEEN → WATCHING bodies show status, current step, and moved-back time; forward-again and HELD cases. |
| AC2 | 3 | Null/absent `reorgedAt` shows no line; the line names no previous state and contains no "from". |
| AC3 | 3 | Bad `reorgedAt` types fail the whole read; mixed reorged/non-reorged payments show line only where appropriate. |
| AC4 | 3 | Frozen-copy pin for the label; `tasks.md` record; no key leaks. |

## 4 · Harness review

### 4.1 Independent run result

- **13 / 13 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T106-1 | Canary: no moved-back line | Killed |
| TR-T106-2 | Line names the previous state | Killed |
| TR-T106-3 | Line only shown while SEEN | Killed |
| TR-T106-4 | Line never shown on HELD | Killed |
| TR-T106-5 | Absent `reorgedAt` fails the read | Killed |
| TR-T106-6 | Numbers/booleans accepted | Killed |
| TR-T106-7 | Objects accepted | Killed |
| TR-T106-8 | Absent `reorgedAt` not read as null | Killed |
| TR-T106-9 | Time is not the reorg time | Killed |
| TR-T106-10 | Line reuses the status label | Killed |
| TR-T106-11 | Label is not the frozen word | Killed |
| TR-T106-12 | Reorged payment marks no current step | Killed |
| TR-T106-13 | Every entry reads first payment's `reorgedAt` | Killed |
| TR-T106-14 | Null `reorgedAt` shows the line | Killed |

## 5 · Notable implementation strengths

### 5.1 Option (a) chosen for moved-back wording

The line does not name the previous state, satisfying the "no inference beyond what the body says" constraint.

### 5.2 Absent `reorgedAt` treated as null

The reader allows missing `reorgedAt` and defaults to `null`, matching the contract's optional field and avoiding unnecessary read failures.

### 5.3 Line appears for any state

The moved-back line renders for reorged payments regardless of current state, including WATCHING, ATTESTED, and HELD. This correctly treats `reorgedAt` as historical.

### 5.4 Forward path unaffected

T105's path and current-step marking remain unchanged; T106 only adds a field to the payment entry.

### 5.5 T105 suite stays green

No edits were needed to T105 tests; the new field is additive and absent `reorgedAt` preserves the T105 entry shape.

## 6 · Deviations from the frozen brief

### 6.1 Moved-back wording uses "by" instead of "after"

The brief proposed copy was "Moved back after a chain reorganisation". The implementation and frozen-copy test pin "Moved back by a chain reorganisation". The meaning is essentially the same, but the exact wording differs from the brief proposal.

**Recommended action:** update the brief's proposed copy to match the implemented/frozen wording, or accept the deviation as an owner copy edit.

## 7 · Conclusion

T106's implementation correctly surfaces reorg reversals without inferring previous states, handles optional `reorgedAt` safely, and keeps T105 green. The whole suite is green at 3623 / 3623, and the independent harness killed every regression.

**Recommended verdict: accept the implementation, with a note to align the brief's proposed copy with the implemented "Moved back by a chain reorganisation" wording.**

---

| | |
|---|---|
| **Named suite** | 13 / 13 |
| **T105 suite** | 22 / 22 |
| **Whole suite** | 3623 / 3623 |
| **Harness (independent run)** | 13 / 13 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
