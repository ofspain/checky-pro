<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T93 · Phase 1 — Specification Extraction

## 1 · Rules

R27 (ADMIN only; its own named test), L4, L6, L11, T89 D2-D3 (the sendable set and trimming).

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: a "Create a role" section after the lookup, with "Role name", "Description (optional)" and "Create role"; COMPLIANCE none |
| AC2 | Snapshot at Create role; a step naming the role and saying it cannot be deleted; Confirm sends `POST /admin/roles` `{name, description}` (description omitted when blank); Cancel returns focus |
| AC3 | 201 → "Role {{name}} was created."; both fields cleared |
| AC4 | 409 → "A role named {{name}} already exists."; 403; 400/500/transport → "Role {{name}} may not have been created."; fields kept for a retry |
| AC5 | Refused locally, nothing sent: names T89 could not later assign (empty after trim, over 64, `/ \ % ;`, `.`, `..`); a description over 255 |
| AC6 | One in flight; independent of the lookup's actions; census; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T93-1** | **Refuse the server-accepted names nothing can use** (U2): the same `isSendableRoleName` as T89, after trimming, so every role the SPA creates is one the SPA can assign. The server's looser rule becomes **FU-T93-1** (backend: refuse or constrain the name set) |
| **OQ-T93-2** | **A confirmation step** (U3), as every ADMIN mutation has, and the step says a role cannot be deleted (measured: no endpoint) |
| OQ-T93-3 | Its own component, `RoleCatalogue.tsx`, rendered by `AdminScreen` for ADMIN after the lookup; T94 adds the list to it |
| OQ-T93-4 | A transport failure may have created the role; "may not have been created" is honest, and a retry answers 409 if it was |
