<!-- MODEL: Claude Opus 5.5 — Phase 5 (Test Plan). -->

# frontend · T87 · Phase 5 — Test Plan

Named suite `adminOperation_adminUnlockAccount_matchesRoleMatrix`, 21 instances.

| AC | Cases | Instances |
|---|---|---|
| AC1 | ADMIN no Unlock on `ACTIVE`/`SUSPENDED`/`PENDING_VERIFICATION`/`DELETED` (probe: shown status, 4); `LOCKED` exactly Look up, Unlock, Suspend, Delete; COMPLIANCE exactly Suspend, Reinstate, Unlock (the lookup's button in the filter, so its absence is asserted) | 6 |
| AC2 | ADMIN A after B, Cancel focused, 200 `ACTIVE`; 200 `SUSPENDED` (Reinstate offered), the same line | 2 |
| AC3 | COMPLIANCE snapshot (message after B still A); 200 body `ACTIVE` and `LOCKED` (`it.each`): the same line, body unread, no status word; Cancel to Unlock | 4 |
| AC4 | 404/403/409/500 (4), transport | 5 |
| AC5 | Suspend replaces Unlock's step; in flight: all three busy, none opens, late line, one POST | 2 |
| AC6 | no key leaks; `tasks.md` | 2 |
