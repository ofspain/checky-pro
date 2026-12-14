<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T93 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/admin/RoleCatalogue.tsx` (new) | The section (D1): intro line, a `<Form>` with "New role name" and "Description (optional)", Create role, its own `StatusRegion`, the step. Its own `inFlight` ref. `openStep` trims both, applies `isSendableRoleName` and the 255-unit limit, marks each refused field, snapshots and opens (D2-D4). `confirm` sends one literal streamed `POST '/admin/roles'`, `{name}` or `{name, description}`; 201/409/403/401/other/transport (D6). 201 clears both fields. `outcomeKey()` is a function, not a module-scope table |
| `features/admin/roleName.ts` (new) | `isSendableRoleName` and its pattern, moved out of `AccountLookup.tsx` (see below) |
| `AccountLookup.tsx` | imports it from `./roleName` |
| `AdminScreen.tsx` | renders `RoleCatalogue` for ADMIN after the lookup |
| `catalogue.ts` | 14 `admin.createRole*` keys |

## Three amendments to the freeze, each forced by an existing instrument

| Freeze said | Changed to | Because |
|---|---|---|
| D2: export `isSendableRoleName` **from `AccountLookup.tsx`** | its own module, `roleName.ts` | T82's account-state scan bounds `AccountLookup`'s importers to **exactly** `AdminScreen.tsx`: it is the one module that names account states, and that bound keeps them on ADMIN's screen. A second importer would loosen it for a function that has nothing to do with states |
| D5 step: "A role cannot be **deleted** once it exists." | "This cannot be undone." | `deleted` is an account state's word; the catalogue-wide scan refuses it in any string, and a reader on an account screen could take it as one. The comment on the key keeps the dependency Kimi asked for (2.4) |
| D5 label: "Role name" | "**New** role name" | the lookup's field is already "Role name" (T89). Two fields with one label on one screen is an accessible-name collision, and T89/T92's suites found the wrong field by label (measured: two failures) |

## Fallout outside the suite

client census +1 POST non-reader (`RoleCatalogue.tsx`); T56: a third admin module, its own pin (`/admin/roles`, one
POST); credential table: a `RoleCatalogue.tsx` `<Form>` row and the table size 13; design system: render sites 20, the
union 43, and the three suites that quote those two literals; key set +14; T85's ADMIN arrival case: three text inputs,
not one (the lookup's ID and the two new fields; still no COMPLIANCE ID field).
