<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T97 · Phase 1 — Specification Extraction

## 1 · Rules

R27 (both lists), L4 and D-033 (the status view is ADMIN's; COMPLIANCE's surface is the ID-only form), L11, T94 D1-D7.

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN and COMPLIANCE: an "Audit events" section, read with one `GET /admin/audit` (no query: the server's defaults) on arrival; no other role reaches the admin area |
| AC2 | One entry per event in the server's order (newest first): When (`Timestamp`), Event (the `eventType` as sent), Outcome ("Succeeded"/"Failed"), Account, Actor (a UUID or "None"), and Detail (only `name`, as "Name: …", when present) |
| AC3 | Paging: "Page N of M"; Older and Newer buttons, each offered only when the page says there is one (`last` / `first`); a page past the end reads "No events." |
| AC4 | An optional account filter: one field "Filter by account ID" and "Show events"; a non-UUID is refused locally (the server answers 500); blank clears the filter; a filter resets to the first page |
| AC5 | Loading, could-not-load (403, 500, transport, a non-200 2xx, an invalid body) and "No events." lines; a 401 is the boundary's; only the newest read lands |
| AC6 | No `sort` is ever sent; text not markup; no key leaks; census, T56 (a FIFTH module, reachable by COMPLIANCE), `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T97-1 (owner)** | **COMPLIANCE's filtered audit is an account's history**, including `account.deleted`, which D-033/L4 keep out of COMPLIANCE's ID-only form. The contract grants it and R27 names it, so T97 builds it; **the owner should confirm** that the audit read is meant to be COMPLIANCE's, filter included |
| **OQ-T97-2** | **Event types are shown as sent**, not translated: the catalogue would lag every new type, and an unknown type would then need a fallback anyway |
| **OQ-T97-3** | **`ip`, `userAgentHash`, `traceId` are not shown**: `traceId` is empty everywhere, the hash means nothing to a reader, and IP is personal data no R27 operation needs; a follow-up can add it |
| OQ-T97-4 | **Validation:** `content` an array; each event an object with a number `id`, a string `occurredAt`, a string `eventType`, `outcome` one of the two, `details` an object; `first`/`last` booleans; `number`/`totalPages` numbers. Anything else fails the read |
| OQ-T97-5 | **A new component, `AuditLog.tsx`**, rendered by `AdminScreen` for both roles after their own section |
| OQ-T97-6 | Page size: the server's default (50), never sent |
