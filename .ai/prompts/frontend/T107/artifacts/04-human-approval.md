<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T107 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): freeze after 2.1-2.3 |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | duplicate the live body, labelled, rather than import it | **Accepted** (D1). Test files export nothing in this repo |
| 2.2 | every `<time>` in the entry equals exactly `[reorgedAt]`; SEEN unmarked | **Accepted** (D2) |
| 2.3 | `confirmedAt`-independence asserted, may combine with AC1 | **Accepted** (D2) |
| 2.4 | the value is in AC2-AC3 | **Accepted** |
| 2.5 | a failing case's fix is limited to `InvoiceDetailScreen.tsx` | **Accepted** (D3) |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx`. The live SEEN → WATCHING body is duplicated with a comment citing T106 00 §2 as its capture. It imports nothing from another suite |
| D2 | **Cases:** AC1, the entry stands at Watching (status, only step 1 marked, the line present while `confirmedAt` is null as sent). AC2: every `<time>` in the entry is exactly `[reorgedAt]`, never `seenAt`; SEEN and every later step carry no attribute. AC3: the line also shows with `confirmedAt` null and `seenAt` null (the line rests on `reorgedAt` alone). Plus the record |
| D3 | No production change expected. A failing case is fixed in `InvoiceDetailScreen.tsx` only |
