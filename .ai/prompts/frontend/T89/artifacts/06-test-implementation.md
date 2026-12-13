<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T89 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_assignRole_matchesRoleMatrix.test.tsx`: **35 cases**.

| AC | Cases |
|---|---|
| AC1 | offered on ACTIVE/LOCKED/SUSPENDED/PENDING (×4); not on DELETED; COMPLIANCE none |
| AC2 | step names both, focus on Cancel, field edits after Assign change nothing, Confirm sends the snapshot; Cancel; Enter is Assign; trimmed, never re-cased |
| AC3 | 204 → line, account kept, re-read (Loading → new list); the lookup's late read never restores the old list (Kimi 2.1); row kept during the POST; the success copy pinned by value |
| AC4 | 404/409/403/500/transport → own line, account kept, re-read only on 500/transport (×5) |
| AC5 | refused ×9; 64 chars and `. ? # +` inside sendable; space and é sent encoded; refusal closes a step and clears |
| AC6 | one in flight both ways; a new lookup supersedes and clears the field; no key leak; `tasks.md` |

## 2 · Fallout outside the suite (from failures)

| File | Why | Change |
|---|---|---|
| sign-in challenge scan (`loginChallenge…`) | `authenticator` in the catalogue 12 → 13; the 409 key; a second `<Form>` in `AccountLookup` | count 13; `PERMITTED_MFA_COPY` row; credential row count 2 |
| SAS refusal scan | the 409 value names the app | `PERMITTED_COPY` row (T74's `apiKeys.requirementMessage` precedent) |
| T28 role gates | a third `!== 'deleted'` (D1) | count 3 |
| client census | `POST`, `non-reader`, `streams: true` | +1 row |
| T56 pin | `…/roles/{roleName}`, a fifth POST | updated |
| design-system key set | 12 keys | +12 |

## 3 · Gates

Named **35 / 35**; whole **3005 / 3005**, 73 files; `tsc` 0; `oxlint` 0.
