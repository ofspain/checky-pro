<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T92 · Phase 1 — Specification Extraction

## 1 · Rules

R27 (ADMIN only; its own named test), R20 (no token claims; T90 D5), T89-T91 decisions.

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: "Remove template" beside Assign template, on the template field, on every state but DELETED, its own gate; COMPLIANCE none |
| AC2 | Snapshot from the TEMPLATE field; its own step (not Assign template's, not Remove role's); Confirm sends `DELETE …/role-templates/{name}`; Cancel returns focus to Remove template; Enter in the template field stays Assign template |
| AC3 | 204 → a line true when a role also held another way survives; account kept; Roles re-read |
| AC4 | 404 no such template; 403; 500/transport → may-still-hold, re-read |
| AC5 | T91's refusals with the template line |
| AC6 | One in flight with every action; a lookup supersedes; census; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| OQ-T92-1 | Copy: step "Account {{accountUuid}} will no longer hold template {{templateName}}. A role it also holds directly or through another template stays."; succeeded "Account {{accountUuid}} no longer holds template {{templateName}}."; failed "Account {{accountUuid}} may still hold template {{templateName}}."; notFound "There is no template named {{templateName}}." |
| OQ-T92-2 | No self-ADMIN guard (R20, T90 D5); FU-T90-1 widened to templates |
| OQ-T92-3 | 409 mapped to the failed line, as T90 (never produced) |
