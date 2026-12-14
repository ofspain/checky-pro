<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T96 · Phase 1 — Specification Extraction

## 1 · Rules

R27, L11, T94 D1-D7 (the role list), T95 D1-D8.

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: an "All templates" list after the template form, read with one `GET /admin/role-templates` on arrival; COMPLIANCE: no read, no list |
| AC2 | One entry per template, sorted by name in code-unit order: Name (padded names marked, T94 D4), Description (or "None" for `null`, `''`, absent, non-string), Roles (the names sorted in code-unit order, joined with ", ") |
| AC3 | A loading line, then the list; "No templates." for `[]`; a could-not-load line for 403, 500, transport, a 2xx that is not 200, and a body that is not a valid array; a 401 is the boundary's |
| AC4 | Read again after a create answered 201 or a failure that cannot say (400, 500, transport); not after 409, 404 or 403; the list stays during a re-read; an older read never lands over a newer one |
| AC5 | Names, descriptions and roles render as text |
| AC6 | No key leaks; census, T56 and the older suites' routing; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T96-1** | **Validation:** an element must be an object with a string `name` and an ARRAY of strings `roleNames`; anything else fails the whole read, as T94 |
| **OQ-T96-2** | **The list's place:** in `TemplateCatalogue`, after its form and step, so the T95 create and its re-read share one component, as T93/T94 do |
| OQ-T96-3 | **An empty `roleNames`** (the server refuses to create one, measured 400) is shown as "None" rather than refusing the read |
| OQ-T96-4 | **The older suites:** route `GET /admin/role-templates` apart, `[]`, beside T94's `GET /admin/roles`, in every suite that already does; T95's suite serves it too |
