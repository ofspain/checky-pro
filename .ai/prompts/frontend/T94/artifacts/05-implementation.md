<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T94 · Phase 5 — Implementation

| File | Change |
|---|---|
| `RoleCatalogue.tsx` | `readRoles()` validates and normalises (D2): an array, every element an object with a string `name`; a description that is not a non-empty string becomes `null`; sorted in code-unit order (D3). `list` state and a `listGeneration` ref; `loadList()` on mount and after a create's `succeeded` or `failed` kind (D1, D5); only the newest read lands; a re-read does not reset the list to loading (D7); 401 sets nothing. Rendered after the step: loading / failed / empty lines, or an `EntryList` of `FieldList`s, Name and Description; a padded name renders through `admin.roleNamePadded` (D4) |
| `catalogue.ts` | 7 `admin.roleList*` / `roleNamePadded` keys; "None" reuses T88's `admin.rolesNone` |

## One amendment to the freeze

D4's list label was "Roles". It is **"All roles"**: "Roles" is already the label of the shown account's row (T88,
`admin.rolesLabel`) on the same screen. Two regions announced with one name is the collision T93 found with "Role
name" (its Phase 5). The named suite pins that the two labels differ.

## Fallout outside the suite: the arrival read

`RoleCatalogue` now sends a request on arrival, so **seven** admin suites saw a call they were not written about. T82's
suite indexes `mock.calls[0]` and queues `mockImplementationOnce` answers; the T88-T93 suites assert exact request lists
and count `…/roles` reads with `endsWith('/roles')`, which `/admin/roles` also matches.

Each of the seven now installs `fetch` as a router: `GET /admin/roles` is answered `[]` **apart from `mockFetch`**,
and every other call reaches `mockFetch` unchanged. No assertion in those suites was edited. The catalogue's reads are
counted in exactly one place, T94's own suite, which does not route them away. The five other admin suites did not fail,
and they are untouched.

Also: client census +1 GET reader (`RoleCatalogue.tsx`, placed before its POST); T56: `RoleCatalogue` reaches
`/admin/roles` with `GET` and `POST`; key set +7.
