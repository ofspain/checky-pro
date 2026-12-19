<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T106 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T106-1 is owner-resolved and 2.2, 2.3, 2.5 are clarified" |
| **Owner items** | **OQ-T106-1** is frozen as proposed, option **(a)**, and is **open to override**. It was put to the owner with both options when Phases 0-2 were reported; the reply was "kimi done". OQ-T106-2 and OQ-T106-3 are decided below |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | lock (a) | **Accepted** (D1) |
| 2.2 | a missing `reorgedAt` reads as null | **Accepted, measured against the contract:** `PaymentResponse.required` (`payments.yaml:359-360`) does not list `reorgedAt`, so an absent key is legal and means not reorged. Failing the read on it would have been wrong. Decides OQ-T106-2 (D2) |
| 2.3 | the line's shape and keys | **Accepted, simplified** (D3). Decides OQ-T106-3 |
| 2.4 | `PaymentEntry` takes `reorgedAt` | **Accepted** (D3) |
| 2.5 | T105 helpers | **Measured at Phase 5**: T105's `statusOf` asserts an entry's `dt`s equal exactly `["Status"]`, so a reorged entry adds a `dt`. No T105 fixture is reorged, so no T105 case changes (D5) |
| 2.6 | label the built body | **Accepted** (D4) |
| 2.7 | forward-again coverage | **Accepted** (D4) |
| 2.8 | no new request | **Accepted** (D3) |
| 2.9 | any state with `reorgedAt` shows the line | **Accepted** (D3) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **The line names no earlier state** (OQ-T106-1, a). The contract carries none, and once a payment moves forward again the edge-set derivation no longer holds |
| D2 | **Reader:** `reorgedAt` absent or `null` → `null`; a string → kept; anything else fails the whole read |
| D3 | **Render:** in `PaymentEntry`'s `FieldList`, after Status, when `reorgedAt` is a string, whatever the state: one `FieldListItem`, label "Moved back by a chain reorganisation" (`invoice.movedBackLabel`), value a `Timestamp` of `reorgedAt`. The path is unchanged (only the current step marked). No new request |
| D4 | **Tests,** `features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx`: the **live** SEEN → WATCHING body (T106 00 §2); a CONFIRMING → SEEN body **built from the code** (the live SEEN body plus `confirmedAt` and `reorgedAt`, labelled); a reorged payment now ATTESTED (built, labelled); `reorgedAt` null and absent (no line); bad types (the read fails); the frozen copy; the record |
| D5 | T105 behaviour is unchanged for every never-reorged payment; its suite stays green unedited |
