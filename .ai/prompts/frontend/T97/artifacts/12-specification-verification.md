<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T97 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **approve, no change**. It states the rows correctly (43) and repeats "41 / 42 killed" beside them (09 §1).
Its strengths are accurate this time, including the flags case (`first` and `last` both false on page 1 of 1) and the
row-11 transient being unreproducible. Nothing else to correct.

## 1 · The task, clause by clause

> **97. listAuditEvents.** Verifies `adminOperation_listAuditEvents_matchesRoleMatrix`. Cites R27. — `tasks.md:169`

| Clause (R27 + contract `[ADMIN, COMPLIANCE]`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `listAuditEvents` | `AuditLog.tsx` via `AdminScreen`; row 3 | **MET** |
| COMPLIANCE is offered it, with the filter (owner, OQ-T97-1) | the same; row 2 | **MET** |
| Any other role does not see the admin area | `AdminRoute` (T81); T97's MERCHANT case | **MET** |
| Its own named test | 47 cases | **MET** |

## 2 · R27 is complete

With T97, every operation R27 names has a frontend task closed with its own named suite. That is ADMIN's sixteen
(T82-T97) and COMPLIANCE's four (T85-T87, T97).

## 3 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `GET /admin/audit`, paged by the server's flags, optionally filtered by a validated account ID, never sending `size`/`sort` | live: PageImpl shape, defaults, clamps, 500s on a bad `sort`/UUID (FU-T97-1), COMPLIANCE's filtered read | AC1-AC6 ×47 |

## 4 · Carried

FU-T97-1 (new), FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1,
FU-T39-1; local probe roles and templates.

## 5 · Final gates

`tsc` 0, `oxlint` 0, **3269 / 3269**, 81 files.

## 6 · Verdict

**PASS.**
