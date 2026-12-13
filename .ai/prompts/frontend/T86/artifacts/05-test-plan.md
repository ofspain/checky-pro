<!-- MODEL: Claude Opus 5.5 — Phase 5 (Test Plan). -->

# frontend · T86 · Phase 5 — Test Plan

Named suite `adminOperation_adminReinstateAccount_matchesRoleMatrix`, 24 instances.

| AC | Cases | Instances |
|---|---|---|
| AC1 | ADMIN no Reinstate on `ACTIVE`/`LOCKED`/`PENDING_VERIFICATION`/`DELETED` (probe: the shown status, 4); `SUSPENDED` offered exactly Reinstate, Delete; COMPLIANCE Suspend then Reinstate, no submit, no lookup | 6 |
| AC2 | ADMIN A after B, Cancel focused, 200 `ACTIVE`; 200 `PENDING_VERIFICATION` (Activate and Suspend back); 409 already-lifted | 3 |
| AC3 | COMPLIANCE snapshot A; 200 with email + `ACTIVE`: nothing shown, body unread (spies); Cancel focus to Reinstate | 3 |
| AC4 | COMPLIANCE 404/403/409/500 (4), transport | 5 |
| AC5 | Suspend replaces Reinstate's step; in flight: both busy, neither opens, Enter shows nothing, late line, one POST | 2 |
| AC6 | Enter invalid; Enter valid (probe, refusal withdrawn, `aria-invalid` cleared); valid Enter keeps the step; no key leaks; `tasks.md` | 5 |
