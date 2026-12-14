<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T92 · Phase 5 — Implementation

| File | Change |
|---|---|
| `AccountLookup.tsx` | `'removeRoleTemplate'` joins `ActionName`, `RoleAction`, `isRoleAction()`, `OFFERED` (its own `!== 'DELETED'`), `KEYS` (409 → failed line), `MESSAGE_ID` (D1, D4). `openRoleStep` reads the template field for both template actions. A literal streamed `DELETE …/role-templates/{templateName}` (D5). The template field renders if either template gate is offered; Assign template and Remove template each ask their own (D2). Enter stays Assign template (D3) |
| `catalogue.ts` | 9 `admin.removeTemplate*` keys. The refusal line and field label are T91's |

## Correction to the freeze

04 AC4 said a 409 shows the failed line "and re-read". The code never re-reads on a 409: `finish('conflict')` is not
`succeeded` or `failed`, exactly as T90's AC4 asserts for Remove role. The frozen text is corrected in place, with a
note, and the suite asserts one read.
