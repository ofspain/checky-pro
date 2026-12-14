<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T96 · Phase 6 — Test Implementation

`adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx`: **33 cases**. Every `GET /admin/role-templates`
reaches `mockFetch` and is counted; the role list is served three roles.

| AC | Cases | What |
|---|---|---|
| AC1 | 2 | ADMIN: exactly one template read on arrival, "All templates"; COMPLIANCE: no read, no list, no loading line |
| AC2 | 6 | template order (mixed case); each template's roles sorted and joined; descriptions (given, `null`, `''`, absent, non-string); `roleNames: []` reads "None" and is accepted; padded template AND role names marked; `[]` gives "No templates." with the form still offered |
| AC3 | 12 | loading then list; ten failures (403, 500, transport, a **202** with an array, a non-array body, a null element, a non-string name, no `roleNames`, a non-array `roleNames`, a non-string role); 401 (the boundary's outcome) |
| AC4 | 10 | after a 201 the created template appears; read counts for seven create outcomes; the list stays during a re-read; an older read landing late is ignored |
| AC5 | 1 | markup in name, description and role is text |
| AC6 | 2 | no key leaks (loaded, empty, loading, failed); `tasks.md` |

Named **33 / 33**; whole **3222 / 3222**.
