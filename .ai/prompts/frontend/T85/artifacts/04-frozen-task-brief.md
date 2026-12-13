<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T85 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T85 — adminSuspendAccount (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |
| **Owner decision** | OQ-T84-4 (2026-12-13): COMPLIANCE acts through an ID-only form and never sees account details |

## 0 · Checked before freezing

| Kimi | Source | Finding |
|---|---|---|
| §3.1 `suspend: ['ACTIVE','LOCKED','PENDING_VERIFICATION'].includes(shown.status)` | T28's gate pattern (`identityErrors…test.tsx`, `ACCOUNT_STATE_GATE`): receiver `account\|user\|session.status [=!]==`, literal `[=!]== 'LOCKED'…`, `case 'LOCKED':`, and `.includes('MERCHANT'\|'ADMIN'` | **Invisible to the scan**: none of the four shapes matches an array literal's `.includes(x.status)`. A state gate the instrument cannot see is the one it exists for. And it is not the server's rule: `Account.suspend()` refuses `SUSPENDED` and `DELETED` and accepts the rest |
| §2 `AdminScreen`: `const roles = currentRoles(); const isAdmin = hasRole(roles, 'ADMIN')` | T28's D-033 control asserts `screen` matches `/hasRole\(currentRoles\(\), 'ADMIN'\)/` | **Breaks the control** that proves the lookup ADMIN-only. Keep that expression verbatim |
| §4.1 `confirm()` reads `accountUuid.trim()` **at Confirm** | the field stays editable while the step is open | **Wrong target**: open the step on A, edit the field to B, Confirm → **B is suspended** under a message that named A. The target is the ID the step was opened for |
| §8 AC5 "a new ID submit supersedes a pending request"; §4.1 has **no generation** and `submit()` sets an `invalid` outcome even while busy | T82 Phase 4 (measured there) | **The T82 defect again**: an invalid entry while a request is in flight, then the late response's line overwrites "Enter an account ID." Either a generation or no submit while busy. Frozen: **no submit while busy** (D5) |
| §7 `suspendedMessage` as a key name, used in the new module | T28's source scan, `ALWAYS_FORBIDDEN_STATE` (`…\|suspended\|deleted…`, case-insensitive) over production source | A key **string** containing "suspended" in `ComplianceAccountActions.tsx` is a state-word hit in a module **no D-033 row may cover** (that table's bound is ADMIN-only reach). Keys named without the word (D4) |
| §8 AC6 "T28's D-033 control asserts `AccountLookup` is the only module with `/admin/` literals for GET" | the control's three checks | **Misdescribed**: it checks rows are load-bearing, current, and that `AccountLookup`'s one importer gates it on ADMIN. It says nothing about literals. Unchanged by this task, which is the point |
| §4.2 COMPLIANCE never reads the 200; §6 census rows | census classifier (per statement) | **Correct** |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `AdminScreen`: `const isAdmin = hasRole(currentRoles(), 'ADMIN');` (verbatim) and `const isCompliance = !isAdmin && hasRole(currentRoles(), 'COMPLIANCE');`. `{isAdmin ? <AccountLookup /> : null}` (verbatim) then `{isCompliance ? <ComplianceAccountActions /> : null}`. ADMIN wins |
| **D2** | ADMIN: `suspend` joins T84's table. `OFFERED.suspend = shown.status !== 'SUSPENDED' && shown.status !== 'DELETED'` (the server's rule, visible to T28). Order **activate, suspend, delete**. Literal `.POST('/admin/accounts/{accountUuid}/suspend', …)` in its own statement, reading its 200 (T84 D3) |
| **D3** | `features/admin/accountUuid.ts`: `UUID_RE`, `isValidUuid` moved from `AccountLookup.tsx`, imported by both. No admin literal in it |
| **D4** | Catalogue, shared by both surfaces, key **names** free of state words: `suspendAction` 'Suspend this account' (ADMIN) / `suspendByIdAction` 'Suspend' (COMPLIANCE form button); `suspendConfirmMessage` 'Account {{accountUuid}} will be suspended until it is reinstated.'; `suspendCancelAction` 'Cancel'; `suspendConfirmAction` 'Suspend'; `suspendSubmitting` 'Suspending…'; `suspendSucceededMessage` 'Account {{accountUuid}} was suspended.'; `suspendNotFoundMessage` 'No account was found with ID {{accountUuid}}.'; `suspendForbiddenMessage` 'You do not have access to suspend account {{accountUuid}}.'; `suspendConflictMessage` 'Account {{accountUuid}} could not be suspended in its current state.'; `suspendFailedMessage` 'Account {{accountUuid}} may not have been suspended.'. Plus `complianceIdLabel` 'Account ID' and `complianceExplanation` 'Enter the ID of the account to act on.' |
| **D5** | `ComplianceAccountActions.tsx`: `TextField` (ID), a **Suspend** submit. Submit while a request is in flight does **nothing** (checked first). Otherwise: invalid → `admin.enterAccountId`, step closed, no request; valid → the trimmed ID is **snapshotted** and the step opens naming it (focus to Cancel). Confirm sends for the **snapshot**, never the field. Cancel closes, focus to Suspend |
| **D6** | COMPLIANCE request: literal `.POST('/admin/accounts/{accountUuid}/suspend', { params, parseAs: 'stream' })`, settled on **status alone**; the body is never read (census `non-reader` / `streams: true`). 200 → `suspendSucceededMessage`; 404/403/409/else/transport → the four lines; 401 → nothing. Every line in the `StatusRegion`, in a `FocusHolder`, focused (T83 D6). Busy: `suspendSubmitting` in the region, Suspend `aria-busy` |
| **D7** | T56 pin: modules with `/admin/` literals are **exactly** `AccountLookup.tsx` (paths `{…}`, `{…}/activate`, `{…}/suspend`; methods `DELETE`, `GET`, `POST`) and `ComplianceAccountActions.tsx` (paths `{…}/suspend` only; methods `POST` only: **no `GET`**, so no lookup) |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | `["COMPLIANCE"]`: the ID form and Suspend; no lookup, no `GET`. `["ADMIN"]` and `["ADMIN","COMPLIANCE"]`: the lookup, **no** ID form. ADMIN: Suspend on shown `ACTIVE`, `LOCKED`, `PENDING_VERIFICATION`; not on `SUSPENDED`, `DELETED` |
| **AC2** | ADMIN: look up A, field to B, Suspend, Confirm → one `POST …/A/suspend`; 200 shows `admin.statusSuspended`, Suspend gone, Delete still there, line announced and focused. Order activate, suspend, delete on a pending account |
| **AC3** | COMPLIANCE: ID A, Suspend → step names A, focus Cancel; edit the field to B; Confirm → one `POST …/A/suspend`. 200 body carrying an email and `SUSPENDED`: the success line names A; **the email appears nowhere, and no status word appears** |
| **AC4** | COMPLIANCE outcomes 404/403/409/500/transport: own lines naming the ID, announced, focused, no server text. ADMIN outcomes as T84 (one case per line is enough: the machinery is T84's) |
| **AC5** | COMPLIANCE busy: busy line, Suspend `aria-busy`; submit while busy (valid **or** invalid entry) changes nothing and sends nothing; the late line lands naming A |
| **AC6** | Census from failures; T82-T84 suites unchanged and green |

## 3 · Carried

OQ-T85-3 (COMPLIANCE can probe IDs for existence; server's), OQ-T83-4, OQ-T82-1, FU-T39-1.
