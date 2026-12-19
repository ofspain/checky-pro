<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T110 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T110-1 and OQ-T110-2 are owner-resolved" |
| **Owner items** | **OQ-T110-1 and OQ-T110-2 are frozen as proposed, option (a) each, open to override.** Both were put to the owner with their options when Phases 0-2 were reported; the reply was "kimi done" |

## 1 · Kimi's findings

| § | Finding | Verdict |
|---|---|---|
| 2.1 | lock (a), with a named interval constant | **Accepted** (D1) |
| 2.2 | a slow, older response must not overwrite a newer one | **Accepted** (D2): a cycle counter |
| 2.3 | a 404 on refresh keeps the last good view | **Accepted** (D3) |
| 2.4 | the announcement's copy and trigger; multiple changes | **Accepted, decided:** one line per changed payment, in server order. A payment appearing for the first time counts as a change. The invoice's state is not announced (D4) |
| 2.5 | an unchanged refresh moves no focus | **Accepted** (D5) |
| 2.6 | the fake-timer pattern | **Accepted** (D6) |
| 2.7 | unmount and hidden-tab tests | **Accepted** (D6) |
| 2.8 | record the cost | **Accepted**: two GETs per 5 s per open, visible detail screen. T123-T127 may later add a push trigger |
| 2.9 | the invoice follows to Paid | **Accepted** (D6) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **(OQ-T110-1 a)** `REFRESH_INTERVAL_MS = 5000`, in `paymentState.ts`. The first read happens on arrival, as now. While the document is visible, the screen re-reads the invoice and its payments every interval, with the same generated-client calls. On `visibilitychange`: hidden clears the interval; visible re-reads at once and restarts it. Unmount clears the interval and the listener, and drops any late response |
| D2 | Each read cycle takes a number. A response is applied only if its cycle is the latest started |
| D3 | **Refreshes only:** a network failure, non-200, 404 or a body the reader rejects keeps the last good invoice or payments view, with no message. A 401 goes to the boundary, as now. **The first read keeps today's rules unchanged** (notFound, failed, paymentsFailed) |
| D4 | **(OQ-T110-2 a)** When a refresh's payments differ from the shown ones, the region holds one line per payment whose `state` changed or which is new: "Payment status: {{status}}" (`invoice.paymentStatusChanged`), with `status` the payment's status words (`STATUS_KEYS`). It is not shown on the first read. It is kept until the next change, so a refresh with no change leaves the region alone. The invoice's state is not announced |
| D5 | No `focus()` call on any refresh. The heading is focused once, on arrival |
| D6 | **Tests,** `features/invoices/paymentStateUpdatesWithoutReload.test.tsx`, with fake timers and a fetch that answers from a script of bodies: <ul><li>SEEN → FINALIZED → ATTESTED, with the invoice OPEN → PAID, on live bodies;</li><li>a live reorg (WATCHING) and a live HELD;</li><li>failure, 404 and a bad body all keep the view, and the next good read applies;</li><li>a stale cycle is dropped;</li><li>a hidden tab makes no request, and becoming visible re-reads at once;</li><li>no request after unmount;</li><li>announcements on change only, not on arrival;</li><li>focus kept on an unchanged refresh;</li><li>the record</li></ul> |
