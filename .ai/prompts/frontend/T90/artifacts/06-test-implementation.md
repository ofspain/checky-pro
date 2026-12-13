<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T90 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_removeRole_matchesRoleMatrix.test.tsx`: **28 cases**.

| AC | Cases |
|---|---|
| AC1 | Remove beside Assign on four states (×4); not on DELETED; COMPLIANCE no lookup, no Remove |
| AC2 | its own step (not Assign's), caveat, focus on Cancel, snapshot; Cancel returns focus to **Remove**; Enter is Assign, never Remove; Remove replaces an open Assign step |
| AC3 | 204 → directly line, account kept, re-read; a template-held role stays listed; copy pinned by value |
| AC4 | 404/403/409/500/transport (×5), re-read only on 500/transport |
| AC5 | refusals for Remove (×5); trimmed, encoded, not re-cased |
| AC6 | one in flight both ways (Remove/Assign/Suspend); a lookup supersedes; no key leak; `tasks.md` |

## 2 · Fallout outside the suite (from failures)

| File | Change |
|---|---|
| client census | a second `DELETE` row, `non-reader`, streamed (sorted before the reader row) |
| T56 pin | methods gain a `DELETE`; no new path |
| T28 role gates | `!== 'deleted'` count 4 |
| design-system key set | +9 |

No MFA-copy scan fired: no removeRole value names a factor.

## 3 · Gates

Named **28 / 28**; whole **3033 / 3033**, 74 files; `tsc` 0; `oxlint` 0.
