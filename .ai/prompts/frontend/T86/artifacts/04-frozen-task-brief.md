<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T86 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T86 — adminReinstateAccount (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Kimi | Source | Finding |
|---|---|---|
| §3.4 one call `.POST(path, …)` with `path` a ternary | T84 D3 (the same proposal, refused); census and T56 method regex `\.(POST)\(\s*['"`]\/admin\/` | **Refused again.** A computed path hides the call from T56's method pin (the form would read as **no** method) and puts two endpoints under one census statement. One literal call per action |
| §3.5 a "Validate ID" submit button | the form's purpose | **A button that does nothing on a valid ID** is a control with no outcome. Dropped: no submit button. Enter in the field still submits the `Form` (one text field: implicit submission), which only validates (D3) |
| §3.6 focus after Cancel to "the Form submit button" | — | Follows from the button above; gone with it. Focus returns to **the action button that opened the step**, as ADMIN's (T83 D4) |
| §3.2 a valid Enter **closes** an open step | — | Enter while a step is open would silently withdraw it. A valid Enter changes **nothing** (D3) |
| §8 AC5 "Reinstate step open, press Suspend: Suspend's step **does not open**" | its own §3.3 `openStep` (which replaces); T84 AC3 ("opening Activate after Delete replaces the step") | **Contradicts its own code and the ADMIN rule.** Not in flight → the new step **replaces** the old one. Only in flight does nothing open |
| §2.1 "activate and reinstate never coexist with each other **or with suspend**" | `OFFERED` | Half false: `PENDING_VERIFICATION` is offered Activate **and** Suspend (T85 AC2's order case). Reinstate coexists with neither. Order accepted |
| §7, §11 "`reinstateNoLongerSuspendedMessage`… allowed in the ADMIN module" | T28: `PERMITTED_STATE_DISPLAY` admits `AccountLookup.tsx` the word "suspended" in **source**; the **catalogue** scan is separate (`PERMITTED_STATE_COPY`) | Source half right; **misses the catalogue row** its value needs (as T83's `deleteAlreadyDeletedMessage` has) |
| §7 `reinstatedMessage` | T85 D4 naming (`suspendSucceededMessage`) | Renamed `reinstateSucceededMessage`, consistent with T85 |
| §6 T85 suite change only in the COMPLIANCE helpers | T85 suite | **Correct**, plus its AC5 busy case's "submit while busy" lines (Enter no longer opens a step, so "no step while busy" must press the action button) |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | ADMIN: `reinstate` joins the table. `OFFERED.reinstate = shown.status === 'SUSPENDED'`; order **activate, reinstate, suspend, delete**; literal `.POST('/admin/accounts/{accountUuid}/reinstate', …)` reading its 200 |
| **D2** | COMPLIANCE becomes an action table: `COMPLIANCE_ORDER = ['suspend', 'reinstate']` (T87 adds unlock). One `ActionButton` per action, after the field, each `aria-busy` while **any** action is in flight. Keys shared with ADMIN's `KEYS` entries (same catalogue keys) except 409 (D5) |
| **D3** | The `Form` has **no submit button**. Its `onSubmit` (Enter in the field): in flight → nothing; invalid → `enterAccountId`, step closed; valid → **nothing changes** |
| **D4** | Pressing an action: in flight → nothing; invalid → `enterAccountId`, no step; valid → `pending = { action, accountUuid: trimmed }` (snapshot), the step names action and ID, focus Cancel. Pressing another action while a step is open **replaces** it. Cancel → focus to the button that opened it. Confirm → that button holds focus, busy |
| **D5** | One literal call per action, each settled on status alone; body never read. COMPLIANCE's 409 line per action: `suspendConflictMessage` (T85), `reinstateConflictMessage` 'Account {{accountUuid}} could not be reinstated in its current state.' |
| **D6** | Catalogue: `reinstateAction` 'Reinstate this account', `reinstateConfirmMessage` 'Account {{accountUuid}} will be reinstated.', `reinstateCancelAction` 'Cancel', `reinstateConfirmAction` 'Reinstate', `reinstateSubmitting` 'Reinstating…', `reinstateSucceededMessage` 'Account {{accountUuid}} was reinstated.' (**no resulting state**, both surfaces), `reinstateNotFoundMessage`, `reinstateForbiddenMessage`, `reinstateNoLongerSuspendedMessage` 'Account {{accountUuid}} is no longer suspended.' (ADMIN 409; T28 copy row), `reinstateConflictMessage` (COMPLIANCE 409), `reinstateFailedMessage` '…may not have been reinstated.' |
| **D7** | T56 per-module pin: lookup 4 paths, `DELETE, GET, POST ×3`; form `…/reinstate`, `…/suspend`, `POST ×2` |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: Reinstate only on shown `SUSPENDED` (probe each other state); order on `SUSPENDED` = Reinstate, Delete. COMPLIANCE: Suspend and Reinstate, no lookup, no submit button. ADMIN+COMPLIANCE: lookup only |
| **AC2** | ADMIN on A, field → B: one `POST …/A/reinstate`. 200 `ACTIVE` → Active, Reinstate gone, Suspend back. 200 `PENDING_VERIFICATION` → that status, Activate and Suspend offered. Line announced and focused |
| **AC3** | COMPLIANCE: Reinstate on A, field → B, Confirm → A; no `GET`. 200 with email and `ACTIVE`: line names A; neither the email nor any status word appears; body unread (spies). Cancel returns focus to Reinstate |
| **AC4** | COMPLIANCE 404/403/409/500/transport own lines; ADMIN 409 `reinstateNoLongerSuspendedMessage`. No server text |
| **AC5** | COMPLIANCE: Reinstate's step open, press Suspend → Suspend's step replaces it. Reinstate in flight: Suspend and Reinstate open nothing and send nothing; both `aria-busy`; Enter with an invalid entry shows no line. Late line names A |
| **AC6** | Enter in the field: invalid → `enterAccountId`; valid → no step, no request. Census from failures; T85's suite changed only in how COMPLIANCE's Suspend is pressed |
