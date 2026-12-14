<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T92 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-14).

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | 404/403 not in the contract; "untestable" | 00 §3 measured each | **Rejected, the fourth time**: measured live, branched on status; FU-T89-2 covers this path |
| 2.2 | Enter is Assign, unexplained | T90 D2 | **Recorded (D3)**: Enter submits the field's form, whose one action is the non-destructive one; Remove is reached only by its own button. Same rule as the role field |
| 2.3 | pin the step copy | — | Pinned (D4). The second sentence is measured (00 §3: a role also held directly survives) |
| 2.4 | 409 is a fallback | — | Agreed (D4): mapped to the failed line, never measured, revise if the contract adds one |
| 2.5 | test all four visibility combinations | both gates are `!== 'DELETED'` | **Partly**: "only one offered" is unreachable while the gates agree, so no test can render it. Instead each gate gets its own mutant rows (as T90 rows 1-4), and the field-on-either gate a predicted-equivalent row (as T90 row 25) |
| 2.6 | the guard across four actions | `openRoleStep`'s one guard | Agreed in part: Remove template blocked while Assign role is out, and Assign template blocked while Remove template is out (AC6). The guard is one line for all four |
| 2.7 | census targets | — | As 02. T56: no new path, a third DELETE |
| 2.8 | snapshot is the current field, not a stale step's | — | Agreed (AC2) |
| 2.9, 2.10 | focus to Remove template; no self-ADMIN guard | — | Agreed; already AC2 / OQ-T92-2 |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `'removeRoleTemplate'` joins `ActionName`, `RoleAction`, `isRoleAction()`, `OFFERED` (`!== 'DELETED'`, its own), `KEYS`, `MESSAGE_ID` |
| **D2** | The template field renders if either template gate is offered; Assign template and Remove template each ask their own |
| **D3** | Enter in the template field opens Assign template. Remove is reached only by its button |
| **D4** | Copy: action "Remove template"; step "Account {{accountUuid}} will no longer hold template {{templateName}}. A role it also holds directly or through another template stays."; confirm "Remove"; cancel "Cancel"; submitting "Removing the template…"; succeeded "Account {{accountUuid}} no longer holds template {{templateName}}."; notFound "There is no template named {{templateName}}."; forbidden "You do not have access to remove templates from account {{accountUuid}}."; conflict and failed "Account {{accountUuid}} may still hold template {{templateName}}." |
| **D5** | A literal streamed `DELETE '/admin/accounts/{accountUuid}/role-templates/{templateName}'`; 204 success; account kept; re-read on succeeded and failed; no self-ADMIN guard (R20; FU-T90-1) |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: Remove template on all states but DELETED; COMPLIANCE: no lookup |
| **AC2** | Snapshot from the template field as it is now (after a cancelled Assign template step with another name); its own step; Confirm sends the snapshot; Cancel → focus to Remove template; Enter is Assign template; opening Remove template replaces an open Assign template step |
| **AC3** | 204 → line, account kept, re-read; a role also held directly stays listed; copy pinned |
| **AC4** | 404, 403, 409, 500, transport → lines; re-read on 500/transport only (409 → failed line, **no** re-read: its kind is `conflict`, as T90's AC4 asserts. Corrected at Phase 5; the frozen text said "and re-read", which the code never did) |
| **AC5** | Refusals with the template line |
| **AC6** | Blocked while Assign role is out; blocks Assign template while out; a lookup supersedes; no key leak; `tasks.md` |
