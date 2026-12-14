<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T92 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_removeRoleTemplate_matchesRoleMatrix.test.tsx`: **28 cases**.

| AC | Cases |
|---|---|
| AC1 | four states (×4); not on DELETED; COMPLIANCE no lookup |
| AC2 | its own step from the field AS IT IS NOW (after a cancelled Assign template step for another name; Kimi 2.8); Cancel → focus; Enter is Assign template (D3); replaces an open Assign template step |
| AC3 | 204 → line, account kept, re-read; a role also held directly stays listed; copy pinned |
| AC4 | 404/403/409/500/transport (×5); re-read on 500/transport only |
| AC5 | refusals (×5); trimmed, encoded, not re-cased |
| AC6 | blocked while Assign role is out, and blocks Assign template while out (Kimi 2.6); a lookup supersedes, B's roles read once and A's never again; no key leak; `tasks.md` |

## 2 · Fallout outside the suite

client census +1 DELETE non-reader, placed beside T90's (sorted, `non-reader` < `reader`); T56 methods + a third
`DELETE`, no new path; T28 `!== 'deleted'` 6; key set +9.

## 3 · Gates

Named **28 / 28**; whole **3089 / 3089**, 76 files; `tsc` 0; `oxlint` 0.
