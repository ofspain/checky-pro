<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T91 · Phase 5 — Implementation

| File | Change |
|---|---|
| `AccountLookup.tsx` | `'assignRoleTemplate'` joins `ActionName`, `OFFERED` (not DELETED), `KEYS`, `MESSAGE_ID` (D1, D4). `RoleAction` and `isRoleAction()` replace the growing `name === 'assignRole' \|\| …` chains (a function, not a module-scope `Set`, which FU-T39-1's scan would flag). `templateName` / `templateNameRefused` state. `openRoleStep(action)` reads the action's own field and sets its own flag (D2). A literal streamed `POST …/role-templates/{templateName}` (D5). Step and lines interpolate `templateName` from the same snapshot. A third `<Form>` with "Template name", then Assign template, under the role controls. A lookup clears both fields and both flags (D6) |
| `catalogue.ts` | 12 `admin.assignTemplate*` keys |

The snapshot state keeps its T89 name (`pendingRoleName`) and now holds a template name for this action. Renaming it
would touch T89-T90 harness anchors for no behavioural change.
