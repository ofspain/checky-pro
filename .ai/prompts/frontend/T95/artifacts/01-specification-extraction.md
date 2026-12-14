<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T95 · Phase 1 — Specification Extraction

## 1 · Rules

R27, L11, T93 D1-D6 (create pattern), T94 D1-D5 (the list), T91 D1 (templates are their own namespace).

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: a "Create a template" section after the role list: "New template name", "Description (optional)", and one checkbox per role in the loaded list; COMPLIANCE none |
| AC2 | Create template snapshots name, description and the checked roles; a step naming the template, its roles, and that it cannot be undone; Confirm sends `POST /admin/role-templates` `{name, roleNames}` (+ description if not blank); Cancel returns focus |
| AC3 | 201 → "Template {{name}} was created."; fields and checks cleared |
| AC4 | 409 exists; 404 "A role you chose no longer exists." and the role list re-read; 403; 400/500/transport failed; fields kept |
| AC5 | Refused locally: the name as T93 (sendable after trim); description over 255 units; **no role checked** |
| AC6 | No checkboxes while the role list is loading or failed: a line says roles must load first, and Create template is refused; own guard; census; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T95-1** | **Checkboxes from T94's list, not a text field** (U1): every name offered exists and is exact, so case, padding and typos cannot 404; T95 measured all three |
| **OQ-T95-2** | **A child component, `TemplateCatalogue.tsx`**, rendered by `RoleCatalogue` and given the loaded roles as a prop: T96's list joins it, and `RoleCatalogue` does not grow a second form and state set |
| OQ-T95-3 | Roles shown in the step in the order the server will store them (sorted, measured), so the step says what will exist |
| OQ-T95-4 | Odd role names (T93's probes) are offered too: `roleNames` travels in a JSON body, which takes any string (no path) |
