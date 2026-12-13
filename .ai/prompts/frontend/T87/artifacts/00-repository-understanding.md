<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T87 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T87 — adminUnlockAccount (R27) |
| **Statement** | *"adminUnlockAccount. Verifies `adminOperation_adminUnlockAccount_matchesRoleMatrix`. Cites R27."* (`tasks.md:159`) |
| **R27** | ADMIN **and** COMPLIANCE. The last of R27's account operations |
| **Owner decision** | OQ-T84-4: COMPLIANCE acts by ID, sees nothing of the account |

## 1 · What exists (T86)

| Thing | Fact |
|---|---|
| ADMIN | `AccountLookup.tsx` table: activate, reinstate, suspend, delete |
| COMPLIANCE | `ComplianceAccountActions.tsx` table: suspend, reinstate; no submit button; snapshot; one guard; one shared `settle` |
| Contract | `POST /admin/accounts/{accountUuid}/unlock`, `[ADMIN, COMPLIANCE]`, "Clear a brute-force lockout", only 200 (`auth.yaml:346-360`) |
| Backend | `AdminAccountController.unlock` → `LockoutService.resetLockout`: **unconditionally** zeroes the lockout row, then `AccountService.unlock`, "a guarded, idempotent no-op unless the account is currently LOCKED" (`LockoutService.java:97-115`, `AccountService.java:325-345`) |

## 2 · Measured live (2026-12-13, fresh accounts)

To get a LOCKED account, `status` was set directly in the local dev database (`update auth.accounts set status='LOCKED'`)
rather than by driving failed sign-ins through the SAS form. `resetLockout` handles the missing lockout row
(`existing.ifPresent`), so the measured path is the one a real lock takes after its row is zeroed.

| Caller → request | Result |
|---|---|
| COMPLIANCE → ACTIVE | **200 `ACTIVE`** (no-op) |
| MERCHANT | 403 |
| COMPLIANCE → unknown | 404 |
| COMPLIANCE → LOCKED | **200 `ACTIVE`** |
| same again | **200 `ACTIVE`** |
| ADMIN → SUSPENDED | **200 `SUSPENDED`** (no-op) |
| ADMIN → PENDING_VERIFICATION | **200**, unchanged |
| ADMIN → DELETED | **200 `DELETED`**, unchanged |

**Unlock never answers 409.** Every known account gets a 200, changed or not.

## 3 · Unknowns

| # | |
|---|---|
| U1 | ADMIN: offer Unlock only on a shown `LOCKED` (the only state it changes). Order |
| U2 | **COMPLIANCE's success line cannot say "was unlocked"**: on an account that was not locked, the 200 means nothing changed. Reading the body to find out would show COMPLIANCE the state |
| U3 | ADMIN's 200 on an account that stopped being LOCKED between lookup and confirm: the shown status (from the body) says what is true; the line must not claim an unlock happened |
| U4 | The 409 lines: unreachable for unlock today (measured). Keep the mapping (shared `settle`) with copy, or not |
| U5 | Census: two more literal `POST`s; T56; T28 gate `=== 'locked'` |
