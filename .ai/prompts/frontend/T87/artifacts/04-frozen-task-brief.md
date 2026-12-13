<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T87 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T87 — adminUnlockAccount (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Kimi | Source | Finding |
|---|---|---|
| §7 copy (mine, from Phase 1) | T28 `ALWAYS_FORBIDDEN_STATE` over catalogue **values** (`locked\|lockout\|…`, case-insensitive) | **Five values hit it**: confirm, submitting, succeeded, failed ("lockout") and conflict ("un**locked**"). Kimi does not mention it; I did not see it in Phase 1 either. Each needs a `PERMITTED_STATE_COPY` row (the T83/T85 precedent: copy naming what the operator's own action addresses). Key **names** are clean: `unlock…` contains neither `locked` nor `lockout` (T28 `FORBIDDEN_STATE_KEY`, T29 `FORBIDDEN_KEY_SOURCE`) |
| §2.1 "`reinstate` and `unlock` never coexist with each other **or with suspend**" | `OFFERED` | **False for unlock**: a `LOCKED` account is offered Unlock **and** Suspend (suspend refuses only SUSPENDED/DELETED). Order on LOCKED: Unlock, Suspend, Delete. Order accepted |
| §6 T85's matrix case asserts `[Suspend, Reinstate]` | T85 suite | **Wrong**: T85's COMPLIANCE case asserts **no submit button** and **Suspend present**, not a list. Only **T86's** asserts the exact list. T85 is unaffected |
| §2 no T28 gate row | T28 `ACCOUNT_STATE_GATE` | `=== 'LOCKED'` is a new gate hit: a row is needed |
| §3.3 literal branch per action, body unread | census, T56 | **Correct** |
| §8 AC3 "the same line whether the mock returns ACTIVE or LOCKED" | — | **Correct, and the key case**: it proves the line does not depend on the body |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | ADMIN: `unlock` joins the table, `OFFERED.unlock = shown.status === 'LOCKED'`; order **activate, reinstate, unlock, suspend, delete**; literal `.POST('/admin/accounts/{accountUuid}/unlock', …)` reading its 200 |
| **D2** | COMPLIANCE: `ACTION_ORDER = ['suspend', 'reinstate', 'unlock']`; literal call, status only, body never read |
| **D3** | Catalogue, as Kimi §7, shared by both surfaces: `unlockAction` 'Unlock this account', `unlockConfirmMessage` 'Any lockout on account {{accountUuid}} will be cleared.', `unlockCancelAction` 'Cancel', `unlockConfirmAction` 'Unlock', `unlockSubmitting` 'Clearing lockout…', `unlockSucceededMessage` 'Any lockout on account {{accountUuid}} has been cleared.', `unlockNotFoundMessage`, `unlockForbiddenMessage` 'You do not have access to unlock account {{accountUuid}}.', `unlockConflictMessage` 'Account {{accountUuid}} could not be unlocked in its current state.' (measured unreachable; kept for the shared mapping), `unlockFailedMessage` 'Any lockout on account {{accountUuid}} may not have been cleared.' |
| **D4** | T28: five `PERMITTED_STATE_COPY` rows (D3's five), each arguing the copy names the **operation**, true whatever the account's state; gate row `=== 'locked'` ×1 |
| **D5** | T86's COMPLIANCE matrix list gains Unlock; T85 unchanged |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: Unlock only on a shown `LOCKED` (probe each other state); on LOCKED exactly Unlock, Suspend, Delete. COMPLIANCE: Suspend, Reinstate, Unlock |
| **AC2** | ADMIN on locked A, field → B: one `POST …/A/unlock`; 200 `ACTIVE` → Active, Unlock gone. 200 `SUSPENDED` (cleared elsewhere, then suspended) → Suspended, Unlock gone, Reinstate offered; **the same line** both times |
| **AC3** | COMPLIANCE snapshot A; field → B; Confirm → A; no `GET`. 200 body `ACTIVE` and 200 body `LOCKED`: **the identical line**, no email, no status word; body unread |
| **AC4** | COMPLIANCE 404/403/409/500/transport lines, no server text |
| **AC5** | Unlock's step replaced by Suspend's; Unlock in flight: all three `aria-busy`, none opens, nothing sent; late line |
| **AC6** | No key leaks; census from failures; `tasks.md` |
