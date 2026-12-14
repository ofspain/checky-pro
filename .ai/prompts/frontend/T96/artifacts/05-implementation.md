<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T96 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/admin/TemplateCatalogue.tsx` | D1-D5: `readTemplates` (validate, normalise the description, sort each template's roles, sort the templates; `byCodeUnit` is a module-scope FUNCTION, not state); list state plus `listGeneration`; `loadTemplates()` (a literal `GET '/admin/role-templates'`; only the newest read lands; only a 200 is read; a 401 sets nothing), run once on mount and after a create answered `succeeded` or `failed`; loading, failed and empty lines as plain `Text` after the step (D2, outside the region: ADMIN keeps three regions); an `EntryList` "All templates" of `FieldList`s (Name, Description, Roles); padded template AND role names marked by a local `shown()` |
| `i18n/catalogue.ts` | 7 `templateList*` keys |

## Fallout

| Suite | Edit |
|---|---|
| client census | a `TemplateCatalogue` GET reader (placed first: `GET` < `POST`) |
| T56 admin modules | `TemplateCatalogue`: `methods: ['GET', 'POST']` |
| key-set pin | +7 |
| the seven suites that route `GET /admin/roles` apart (T82, T88, T89-T93) | the same router now answers `GET /admin/role-templates` too, `[]` (D6) |
| T94's `listRoles` suite | routes `GET /admin/role-templates` apart. It counts ONLY the role list's reads, and its ADMIN arrival case pins "one `GET /admin/roles` and nothing else". It failed on the new read, and that pin stays unedited |
| T95's `createRoleTemplate` suite | its `serve` answers `GET /admin/role-templates` with `[]`. **It passed without this**: `serve` throws on an unexpected request, so the template read silently failed. It is answered so that the suite runs against a loaded list |

No assertion was edited.

## Gates

`tsc` 0, `oxlint` 0, whole **3222 / 3222**, 80 files.
