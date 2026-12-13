<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T86 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T86 — adminReinstateAccount (R27) |
| **Statement** | *"adminReinstateAccount. Verifies `adminOperation_adminReinstateAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:158`) |
| **R27** | ADMIN **and** COMPLIANCE |
| **Owner decision** | OQ-T84-4 (2026-12-13): COMPLIANCE acts through the ID-only form and never sees account details |

## 1 · What exists (T85)

| Thing | Fact |
|---|---|
| ADMIN | `AccountLookup.tsx` action table `activate`, `suspend`, `delete`: offered by shown status, shared step, guard, generation, announced and focused outcome |
| COMPLIANCE | `ComplianceAccountActions.tsx`: ID field, **one** action (Suspend) as the form's submit button; the step acts on a snapshotted ID; the reply settled on status alone; nothing while in flight |
| Contract | `POST /admin/accounts/{accountUuid}/reinstate`, `[ADMIN, COMPLIANCE]`, only 200 → `AccountResponse` (`auth.yaml:330-344`) |
| Backend | `Account.reinstate()`: requires `SUSPENDED`; → `ACTIVE`, or `PENDING_VERIFICATION` if the email was never verified (`Account.java:89-93`) |

## 2 · Measured live (2026-12-13, fresh accounts)

| Caller → request | Result |
|---|---|
| COMPLIANCE → ACTIVE | **409** "cannot reinstate while ACTIVE" |
| MERCHANT | 403 |
| COMPLIANCE → unknown | 404 |
| COMPLIANCE → SUSPENDED (verified) | **200 `ACTIVE`**, full body incl. email |
| same again | 409 |
| ADMIN → SUSPENDED (unverified) | **200 `PENDING_VERIFICATION`** |
| ADMIN → PENDING_VERIFICATION | 409 |
| ADMIN → DELETED | 409 |

## 3 · Unknowns

| # | |
|---|---|
| U1 | ADMIN: Reinstate offered only on a shown `SUSPENDED`. Its place in `ACTION_ORDER` |
| U2 | **COMPLIANCE's form gains a second action.** T85 made Suspend the form's *submit*. With two (three at T87), which does Enter in the field do? |
| U3 | COMPLIANCE's success line must not say what the account became (`ACTIVE` or `PENDING_VERIFICATION` is account state) |
| U4 | ADMIN's 409 line: "is no longer suspended" names a state (T28 copy row); COMPLIANCE's names none |
| U5 | Census: two more literal `POST`s (one reader, one non-reader); T56 per-module pin; T28 gate `=== 'suspended'` |
