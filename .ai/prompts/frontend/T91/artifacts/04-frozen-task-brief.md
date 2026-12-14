<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T91 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-14).

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | 404/409/403 not in the contract; "untestable" | 00 §2 | **Rejected, as T89/T90**: measured live; branched on status; FU-T89-2 widened to this path |
| 2.2 | a template refusal line | 01 AC5 already said "their own line" | Agreed and keyed: `admin.assignTemplateNameRefused` (D3) |
| 2.3 | focus, Enter, layout | — | DOM order is the tab order: role field, its buttons, template field, its button. Enter belongs to the field it is typed in. Both fields carry distinct labels. A lookup clears both (D6). No new layout primitive |
| 2.4 | the 409 line | — | Pinned by value (D4); the live region renders text whole, no truncation exists to assert |
| 2.5 | census targets | — | As 02, from failures |
| 2.6 | template names share the role-name limits? | **measured now** on `…/role-templates/`: `\` → 400; `;`, `.`, `..` → 401; `a.b`, `?`, `é` → 404; 65 chars → 404 (no template can be longer: `createRoleTemplate` caps at 64) | **Confirmed**: identical. `isSendableRoleName` reused |
| 2.7 | re-read "on 204 and non-401 failures" | `AccountLookup.tsx`: `succeeded \|\| failed` | **Wrong, a third time**: 204, 500 and transport only. Frozen as T89 (D5) |
| 2.8 | assert encoding | — | Agreed (AC5) |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `'assignRoleTemplate'` joins `ActionName`; `OFFERED` not DELETED; `KEYS`, `MESSAGE_ID`. A **second** `<Form>` with one `TextField` "Template name", then "Assign template", after the role buttons; shown when its gate is offered |
| **D2** | `openRoleStep` generalised to take the field: trim, `isSendableRoleName`, snapshot, open; its own refusal flag and line |
| **D3** | Refusal line `admin.assignTemplateNameRefused` "Enter a template name the server can take." |
| **D4** | Copy: label "Template name"; action "Assign template"; step "Account {{accountUuid}} will hold the roles of template {{templateName}}."; confirm "Assign"; cancel "Cancel"; submitting "Assigning the template…"; succeeded "Account {{accountUuid}} holds the roles of template {{templateName}}."; notFound "There is no template named {{templateName}}."; forbidden "You do not have access to assign templates to account {{accountUuid}}."; conflict "A role in template {{templateName}} needs an authenticator app set up on account {{accountUuid}} first. Nothing was assigned."; failed "Account {{accountUuid}} may not hold the roles of template {{templateName}}." |
| **D5** | A literal streamed `POST '/admin/accounts/{accountUuid}/role-templates/{templateName}'`; 204 success; account kept; re-read on succeeded and failed; guard, generation, supersession as T89 |
| **D6** | A lookup clears both fields and both refusals |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: the template field and button on all states but DELETED; COMPLIANCE: no lookup |
| **AC2** | Snapshot; its own step (not Assign role's); Confirm sends the snapshot; Cancel returns focus to Assign template; Enter in the template field opens the template step, Enter in the role field still the role step |
| **AC3** | 204 → line, account kept, re-read |
| **AC4** | 404, 409 (with "Nothing was assigned."), 403, 500, transport → lines; re-read on 500/transport only |
| **AC5** | Refusals with the template line (and not the role line); encoded; not re-cased; the role field's refusal does not mark the template field |
| **AC6** | One in flight with every action; a lookup supersedes and clears both fields; copy pinned; census; `tasks.md` |
