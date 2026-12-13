<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T89 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T89): ADMIN assigns a role on the lookup (assignRole, R27)
```

## Commit message

```
A role-name field and Assign under the shown account (not a deleted one).
The name is captured at Assign, confirmed, and sent as typed. Names the
server cannot take in a path are refused first: some answer 401, which
would sign the admin out. The 204 is idempotent, so success says the
account holds the role. The Roles row is re-read under a new generation so
an older read cannot put the old list back.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **35 / 35**; whole **3005 / 3005**; `tsc` / `oxlint` 0 / 0; harness **39 / 39 killable killed**, one predicted
survivor (401), canary live; per-case 34 / 35.

## Next

**T90 — removeRole** (`tasks.md:162`).
