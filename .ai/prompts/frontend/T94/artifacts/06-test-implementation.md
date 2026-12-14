<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T94 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_listRoles_matchesRoleMatrix.test.tsx`: **26 cases**.

| AC | Cases |
|---|---|
| AC1 | ADMIN: exactly one `GET /admin/roles` on arrival and nothing else; "All roles" differs from "Roles". COMPLIANCE: no GET, no list |
| AC2 | code-unit sort with mixed case (`ADMIN, B, USER, a, b`); description shown / None for null, `''`, absent, non-string; padded name marked, its twin not; `.`, `A/B`, `50%` shown; `[]` → "No roles." |
| AC3 | loading then list; 403 / 500 / transport / not an array / non-string name / null element (×6) → could-not-load; 401 → nothing |
| AC4 | 201 → re-read, created role appears; 400/500/transport → 2 reads, 409/403 → 1 (×5); the list stays during a re-read; an older read landing late is ignored |
| AC5 | markup in name and description renders as text, no `<b>`/`<i>` element |
| AC6 | no key leak (loaded, empty, failed); `tasks.md` |

## 2 · Gates

Named **26 / 26**; whole **3146 / 3146**, 78 files; `tsc` 0; `oxlint` 0.
