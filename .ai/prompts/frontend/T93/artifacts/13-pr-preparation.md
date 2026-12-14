<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T93 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T93): ADMIN creates a role (createRole, R27)
```

## Commit message

```
A role-catalogue section after the lookup, with its own guard. No endpoint
removes a role, so creation is confirmed ("This cannot be undone."). The
server creates names its own path endpoints cannot take, so the SPA creates
only names the role field can later send (roleName.ts, shared with the
lookup; FU-T93-1). The description limit is counted in UTF-16 units, as
the server counts it (measured).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **31 / 31**; whole **3120 / 3120**; `tsc` / `oxlint` 0 / 0; harness **32 / 32 killable killed**, one
equivalent, canary live; per-case 30 / 31.

## Next

**T94 — listRoles** (`tasks.md:166`).
