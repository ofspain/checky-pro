<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T97 · Phase 2 — Task Implementation Brief

## Task

**T97 — listAuditEvents** (`tasks.md:169`, R27). The last R27 operation.

## Purpose

ADMIN and COMPLIANCE read the audit trail, newest first, a page at a time, optionally for one account.

## Scope

**In:** `AuditLog.tsx`: the read, paging, the account filter, validation, rendering. **Out:** sorting options (an
invalid `sort` is a 500); a page-size control; IP/user-agent/trace fields (OQ-T97-3); backend (the 500s on a bad
UUID and a bad sort are backend follow-ups).

## Files to Create

`features/admin/AuditLog.tsx`; `features/admin/adminOperation_listAuditEvents_matchesRoleMatrix.test.tsx`.

## Files to Modify

`AdminScreen.tsx` (render it for both roles); `catalogue.ts`; censuses from failures (client census: a GET reader; T56:
a fifth admin module, the first COMPLIANCE reaches besides its form; credential `<Form>` table for the filter; render
sites; key set); every older admin suite that counts requests or regions on arrival (the arrival gains a read for
BOTH roles: COMPLIANCE's suites assert `mockFetch` is never called on arrival).

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal `GET '/admin/audit'` with `params.query` holding only `page` (when not 0) and `accountUuid` (when set).
- Design-system primitives only; its own generation ref; nothing at module scope.
- L4: no catalogue string says "deleted"; an `eventType` the server sends is data, shown as sent.

## Open Questions

**OQ-T97-1 is for the owner** (COMPLIANCE's filtered history vs D-033); OQ-T97-2/3 are the ones Kimi should
challenge. Not blocking: the contract decides who may call it, and both roles are offered it.
