<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T87 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN and COMPLIANCE: `adminUnlockAccount`; its own named test | `requirements.md:89-97` |
| R20 | Admin unlock clears a brute-force lockout | auth spec; `LockoutService` |
| D-033 + OQ-T84-4 | COMPLIANCE by ID, sees nothing | T85 |
| L4, L6, L11 | as T85-T86 | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: Unlock only on a shown `LOCKED`; COMPLIANCE: Suspend, Reinstate, Unlock |
| AC2 | ADMIN: targets the shown account; 200 shows the returned status; Unlock withdrawn once not LOCKED |
| AC3 | COMPLIANCE: snapshot, body unread; the success line is **true whether or not the account was locked** |
| AC4 | 404/403/other/transport lines; the 409 line kept for the shared mapping |
| AC5 | One action at a time across three COMPLIANCE actions |
| AC6 | Census; T85-T86 suites pass (their COMPLIANCE matrix cases list the buttons: they will see a third) |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T87-1** | Success copy, both surfaces: `unlockSucceededMessage` **'Any lockout on account {{accountUuid}} has been cleared.'** True for every 200 the server sends, locked or not, and it names no state. Not "was unlocked" |
| OQ-T87-2 | ADMIN order `activate, reinstate, unlock, suspend, delete` (restoring before restricting; unlock and reinstate never coexist) |
| OQ-T87-3 | Keep a 409 line (`unlockConflictMessage`, stateless) on both surfaces though unreachable today: the server's contract may change, and a 409 with no line would read as "failed". Recorded as measured-unreachable |
| OQ-T87-4 | T85/T86 COMPLIANCE-matrix cases assert the exact button list `[Suspend, Reinstate]`. A third action breaks them by design; each gets Unlock appended |
