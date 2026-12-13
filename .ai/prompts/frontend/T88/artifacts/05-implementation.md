<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T88 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | `RolesState`; `roles` state + `rolesGeneration` ref (D2); `submit()` bumps it and clears roles; `loadRoles(target)` called from the lookup's 200 only (D1); a Roles `FieldListItem` after Created (D3) |
| `i18n/catalogue.ts` | `admin.rolesLabel`, `rolesNone`, `rolesLoading`, `rolesFailed` (D4). First attempt asserted on `createdAtLabel`, which `apiKeys` also has: the script stopped before writing; placed inside `admin` |
| `ComplianceAccountActions.tsx` | unchanged (D5) |

`loadRoles` reads `data` (the client parses), accepts only an array of strings, sorts a copy; a 401 leaves the row
alone (the session boundary navigates); any other status, a malformed 200, or a transport failure is `failed`. Both
handlers check `rolesGeneration` only: `generation` (the lookup's and actions') is untouched.
