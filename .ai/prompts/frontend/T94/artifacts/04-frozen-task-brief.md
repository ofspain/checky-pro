<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T94 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-14).

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | the quote convention is unexplained | — | **Agreed**: replaced by an explicit phrase from the catalogue, read aloud like any text (D4) |
| 2.2 | code-unit sort; pin it with mixed case | — | Agreed (D3, AC2) |
| 2.3 | no refresh: state it | — | Agreed (D6). Same as T88's Roles row, which has no retry either |
| 2.4 | re-read after "403, 400, 500, transport" | 01 OQ-T94-3 already re-read after failed; AC4 omitted it | **Partly**: a **403** created nothing and is not re-read; 400/500/transport are T93's `failed` kind and ARE (D5). 409 is not |
| 2.5 | define body validation | — | Agreed (D2): top level an array; every element a string `name`; a `description` that is not a non-empty string shows "None" |
| 2.6 | T93's arrival expectations change | — | Agreed; from failures |
| 2.7 | COMPLIANCE sends no GET | 01 AC1 said so | Already an AC |
| 2.8 | census targets | — | As 02 |
| 2.9 | the empty list | — | Agreed (D4): a "No roles." line instead of an empty list |
| 2.10 | markup as text | 01 AC5 | Agreed; a case with `<b>` in both |
| 2.11 | a stale read never lands | 02 | Agreed (AC4) |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `RoleCatalogue.tsx` reads `GET '/admin/roles'` on mount (ADMIN only, as the component is). A literal generated-client call, a reader |
| **D2** | Valid: an array whose every element has a string `name`. Anything else, 403, 500 or transport → the could-not-load line. 401 → nothing |
| **D3** | Sorted by name in code-unit order (`a < b`), as T88 |
| **D4** | An `EntryList` labelled "Roles" (key `admin.roleListLabel`); each entry a `FieldList`: "Name" and "Description" ("None" if not a non-empty string). A name that differs from its trim renders as `admin.roleNamePadded` "“{{roleName}}” (with spaces before or after it)". Empty array → "No roles." |
| **D5** | Re-read after T93's `succeeded` and `failed` kinds; not after `conflict` or `forbidden`. A generation ref: only the newest read lands |
| **D6** | No refresh control; a failed list recovers on the next arrival or create |
| **D7** | Loading line "Loading roles…" while the first read is out; a re-read keeps the current list on screen until it lands |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: one `GET /admin/roles` on arrival; COMPLIANCE: no GET, no list |
| **AC2** | 200: the labelled list, sorted in code-unit order (mixed case pinned), Name and Description/None (`null`, `''`, absent, non-string); padded names marked; `[]` → "No roles." |
| **AC3** | Loading line; 403 / 500 / transport / not an array / an element without a string name → could-not-load; 401 → nothing |
| **AC4** | Re-read after create 201, 400, 500, transport; not after 409 or 403; the created role appears; an older read landing after a newer one is ignored; the list stays during a re-read |
| **AC5** | Markup in names and descriptions renders as text |
| **AC6** | Census; T56; key set; `tasks.md` |
