<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T91 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_assignRoleTemplate_matchesRoleMatrix.test.tsx`: **28 cases**.

| AC | Cases |
|---|---|
| AC1 | four states (×4); not on DELETED; COMPLIANCE no lookup |
| AC2 | its own step from the TEMPLATE field (role field also filled), focus Cancel, snapshot; Cancel → focus to Assign template; Enter per field |
| AC3 | 204 → line, account kept, re-read; copy pinned (success, "Nothing was assigned.") |
| AC4 | 404/409/403/500/transport (×5); re-read only on 500/transport |
| AC5 | refusals (×5) with the template line, only the template field marked; the role refusal leaves the template field alone, a sendable template clears its own; trimmed, encoded, not re-cased |
| AC6 | one in flight with Assign role and Remove role; a lookup supersedes and clears both fields; a lookup clears the template refusal; no key leak; `tasks.md` |

## 2 · Fallout outside the suite (from failures)

client census +1 POST non-reader; T56 +path `…/role-templates/{templateName}`, a sixth POST; T28 `!== 'deleted'` 5;
sign-in challenge scan: `authenticator` 14, `PERMITTED_MFA_COPY` row, `<Form>` count 3; SAS refusal scan
`PERMITTED_COPY` row; key set +12.

## 3 · Gates

Named **28 / 28**; whole **3061 / 3061**, 75 files; `tsc` 0; `oxlint` 0.

## 4 · One environmental failure, recorded

The first whole-suite run timed out one T87 case (`Test timed out in 5000ms`) in a 48 s run. The load average then was
**22 on 8 cores**, from outside this suite. Two reruns, each about 24 s: **3061 / 3061**. That file alone: 22 / 22, four
times. The admin screen grows with each R27 task, so its render-heavy suites are the first to feel host load; watched,
not changed.
