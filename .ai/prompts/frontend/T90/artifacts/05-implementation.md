<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T90 · Phase 5 — Implementation

| File | Change |
|---|---|
| `AccountLookup.tsx` | `'removeRole'` joins `ActionName`, `OFFERED` (not DELETED), `KEYS` (conflict → the failed line), `MESSAGE_ID` (D1, D4). `openAssign` → `openRoleStep(action)` (D2). A literal streamed `DELETE …/roles/{roleName}` settled on 204 (D3). The 204 check, account keeping and re-read branch now cover both role actions. A "Remove role" `ActionButton` after Assign, with its own focus ref |
| `catalogue.ts` | 9 `admin.removeRole*` keys |

No self-ADMIN refusal (D5). The refusal line is T89's own key, shared, because it is one check on one field.
