<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T108 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): freeze after 2.1-2.3 |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | label each built body | **Accepted** (D1) |
| 2.2 | the negative assertion's scope: the six step names, the FINALIZED line, no `<a>` | **Accepted** (D2) |
| 2.3 | reorged HELD: labels exactly Status, Moved back; no step list | **Accepted** (D2) |
| 2.4 | no minimal-body case (T105 has it) | **Accepted**. So the CREATED and WATCHING predecessors, which carry no evidence, are dropped from 02's list (D1) |
| 2.5 | cite the live capture | **Accepted** (D1) |
| 2.6 | a failing case is fixed in `InvoiceDetailScreen.tsx` only | **Accepted** (D3) |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **Fixtures:** <ul><li>the **live** FINALIZED → HELD body, its capture cited;</li><li>**built** and labelled: HELD after SEEN (`seenAt` only, `finalizedAt` null), after CONFIRMING (+ `confirmedAt`), after ATTESTED (+ `attestedAt` and `receiptUuid`), and a reorged one (+ `reorgedAt`)</li></ul> |
| D2 | **Per body:** <ul><li>status "On hold";</li><li>no `<ol>` in the entry;</li><li>labels exactly `[Status]`, or `[Status, Moved back]` for the reorged one;</li><li>the entry's text contains none of the six step names nor "Finalized, receipt pending";</li><li>the entry has no `<a>`</li></ul> REACHED first: the status is present. Plus the record |
| D3 | No production change expected; a failing case is fixed in `InvoiceDetailScreen.tsx` only |
