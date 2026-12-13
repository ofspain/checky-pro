<!-- MODEL: Claude Opus 5.5 — Phase 5 (Test Plan). -->

# frontend · T85 · Phase 5 — Test Plan

Named suite `adminOperation_adminSuspendAccount_matchesRoleMatrix`, 23 instances.

| AC | Cases | Instances |
|---|---|---|
| AC1 | COMPLIANCE form, no lookup, no request; `['ADMIN']` and `['ADMIN','COMPLIANCE']` lookup without form (`it.each` 2); Suspend on `ACTIVE`/`LOCKED`/`PENDING_VERIFICATION` (3); none on `SUSPENDED`/`DELETED` (2, probe: the shown status); order Activate, Suspend, Delete | 9 |
| AC2 | ADMIN: A after field → B, Cancel focused, 200 shows Suspended, Suspend gone, Delete kept, line announced and focused; 409 own line, no server text | 2 |
| AC3 | COMPLIANCE: step names A, focus Cancel, field → B, Confirm sends A, no GET; 200 with email + `SUSPENDED`: line names A, email and status absent, `json`/`text` never called; Cancel; invalid ID | 4 |
| AC4 | COMPLIANCE 404/403/409/500 (4), transport | 5 |
| AC5 | COMPLIANCE busy: line, `aria-busy`, valid and invalid submits ignored, late line names A, one POST | 1 |
| AC6 | no key name leaks; `tasks.md` records T85 | 2 |

Earlier suites changed from their own failures (§ Phase 6).
