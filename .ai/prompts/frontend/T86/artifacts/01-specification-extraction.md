<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T86 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN and COMPLIANCE: `adminReinstateAccount`; its own named test | `requirements.md:89-97` |
| D-033 + OQ-T84-4 | COMPLIANCE acts by ID, sees nothing of the account | T85 |
| L4, L6, L11 | as T85 | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: Reinstate only on a shown `SUSPENDED`; COMPLIANCE: Reinstate on its form; matrix as T85 |
| AC2 | ADMIN: targets the shown account; the 200 shows the state it became (`ACTIVE` **or** `PENDING_VERIFICATION`), Reinstate withdrawn, Suspend offered again |
| AC3 | COMPLIANCE: Reinstate acts on the snapshotted ID; the 200's body unread; one line naming the ID, nothing about what it became |
| AC4 | 404/403/409/other/transport lines on both surfaces |
| AC5 | One action at a time across **both** COMPLIANCE actions |
| AC6 | Census; T85's suite passes with at most the form's action-button change argued |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T86-1** | COMPLIANCE's form: **one `ActionButton` per action** (Suspend, Reinstate; Unlock at T87), each opening its own step on the snapshotted ID. Enter in the field submits the `Form`, which **only validates** (shows `enterAccountId` if invalid; nothing otherwise). T85's Suspend becomes an `ActionButton`: T85's suite drives it through `submit()`, so its helpers change. Alternative: a radio choice plus one submit (no radio primitive exists) |
| OQ-T86-2 | ADMIN order `activate, reinstate, suspend, delete`: reinstate and suspend never coexist, nor activate and reinstate; restoring before restricting |
| OQ-T86-3 | Copy: `reinstateSucceededMessage` 'Account {{accountUuid}} was reinstated.' (no resulting state, both surfaces); ADMIN 409 `reinstateNoLongerSuspendedMessage` (state word → T28 row); COMPLIANCE 409 'could not be reinstated in its current state.' |
