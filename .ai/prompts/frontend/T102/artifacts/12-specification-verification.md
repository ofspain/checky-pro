<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T102 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**; accepted. Its AC split is right this time (3/6/7/2/2). Three slips, none touching the
verdict:
- AC5 holds "no new catalogue key": **no such case**; AC5 is the key-leak case and the `tasks.md` record;
- the key-leak case runs "across states": it renders **the live EXPIRED screen only**;
- "Phase 10 identified that rows 9-10 only kill via scan": that was **Phase 7** (07 §2).

## 1 · The task, clause by clause

> **102. Expired invoice.** An EXPIRED invoice shows as expired, not as open. Verifies `expiredInvoiceShownAsExpired`.
> Cites R31. Blocked on Q2. — `tasks.md:197`

| Clause | Where it is met | Verdict |
|---|---|---|
| An EXPIRED invoice shows as expired | "Expired" in the list and on the detail screen, from the live swept body (AC1) | **MET** |
| Not as open | never the word "Open" (AC1); no "Pay to", since the address is unwatched after expiry and a payment to it is never recorded, measured (AC3, OQ-T102-1) | **MET** |
| The state is the server's | an OPEN invoice past `expiresAt` stays "Open", an EXPIRED one before it stays "Expired"; neither screen reads the clock (AC2) | **MET** |
| "Blocked on Q2" | stale since `tasks.md:171-174` (2026-10-21) | **N/A** |
| Its named test | 20 cases | **MET** |

## 2 · What T102 hands on

- **T103** (list → detail) links to a screen that already treats EXPIRED.
- **T110** (live refetch) shows an EXPIRED invoice that later turns PAID (OQ-T102-3); "Pay to" returns with the state.

## 3 · Owner items

**OQ-T102-1** is closed as frozen: no "Pay to" on an EXPIRED invoice. It was put to the owner at Phases 2, 4, 7 and 9
with no override. Keeping the address with a warning instead would be one key and one case.

**Carried:** OQ-T98-7, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates (rerun 2026-12-19)

`tsc` 0, `oxlint` 0, **3496 / 3496**, 86 files. Harness 17 / 17, 0 disagreements; per-case 19 / 20.

## 5 · Verdict

**PASS.**
