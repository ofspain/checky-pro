<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T95 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/admin/TemplateCatalogue.tsx` (new) | D1-D8: props `roleNames: string[] \| null`, `onRolesStale`; own state, `inFlight` guard and refs; a `<Form>` with two `TextField`s; one `Checkbox` per role (padded names marked, T94 D4); refusals for name (`isSendableRoleName`), description (> 255 units) and no role; a step naming the template with an `EntryList` of the chosen roles, code-unit sorted; a literal streamed `POST '/admin/role-templates'`; 201 / 409 / 404 (+ `onRolesStale`) / 403 / 401 / else |
| `features/admin/RoleCatalogue.tsx` | renders `<TemplateCatalogue>` after its list with the loaded names (or `null`) and `loadList` |
| `i18n/catalogue.ts` | 20 `createTemplate*` keys |

## Fallout: censuses and pins (every row a decision, as in T93/T94)

| Suite | Edit |
|---|---|
| client census | a `TemplateCatalogue` POST non-reader, streamed |
| T56 admin modules | a FOURTH module, `{paths: ['/admin/role-templates'], methods: ['POST']}` |
| credential `<Form>` table | a `TemplateCatalogue` row (count 1); size 13 → 14 |
| design-system render sites | `TemplateCatalogue.tsx`; 20 → 21; union 43 → 44; the three suites quoting those literals |
| key-set pin | +20 |

## Deviations: two older suites' assertions WERE edited (unlike T94)

They count elements on ADMIN's whole screen, and the template section adds to them:

- `adminOperation_createRole…`: `catalogueRegion()` asserted **2** status regions; now **3** (the template's comes
  after it, so index 1 still names the role catalogue's region).
- `adminOperation_adminSuspendAccount…`: ADMIN arrival's text inputs **3 → 5**.

Each edit carries a comment naming T95. No assertion's MEANING changed.

## Gates

`tsc` 0, `oxlint` 0, whole **3188 / 3188**, 79 files.
