<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T91 · Phase 1 — Specification Extraction

## 1 · Rules

R27 (ADMIN only; its own named test), T83 D3-D6, T89 D2-D7, T90 D1-D2, L4, L6, L11, R20.

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: a **second field**, "Template name", and "Assign template", on every state but DELETED; COMPLIANCE none |
| AC2 | Snapshot at Assign template; its own step naming template and account; Confirm sends `POST …/{A}/role-templates/{name}`; Cancel returns focus to its button; Enter in the template field is Assign template |
| AC3 | 204 → a line true under idempotence; the Roles row re-read |
| AC4 | 404 no such template; 409 a role in it needs an authenticator app on the account, and nothing was granted; 403; other/transport → may-not-have, re-read |
| AC5 | T89's refusals, on the template field, with their own line |
| AC6 | One in flight with every action; a lookup supersedes and clears both fields; census; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T91-1** | **A second field**, not the role field with a third button: a role name and a template name are different namespaces (a role and a template may share a name), and one field with "Assign role", "Remove role", "Assign template" makes which-namespace an accident of which button is pressed. T92's Remove template joins this field |
| OQ-T91-2 | Copy: success "Account {{accountUuid}} holds the roles of template {{templateName}}."; 409 "A role in template {{templateName}} needs an authenticator app set up on account {{accountUuid}} first. Nothing was assigned." (measured atomic); 404 "There is no template named {{templateName}}." |
| OQ-T91-3 | Not on DELETED, as T89 (the server accepts it; OQ-T89-3 widened) |
