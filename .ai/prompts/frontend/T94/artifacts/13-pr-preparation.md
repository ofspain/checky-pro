<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T94 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T94): ADMIN sees every role (listRoles, R27)
```

## Commit message

```
"All roles" beside the form that creates them: read on arrival and after
a create that may have changed it, validated, sorted in code-unit order,
descriptions or None, and a name with spaces around it marked in words.
The seven older admin suites answer the catalogue's read apart from the
calls they were written about; none of their assertions changed.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **28 / 28**; whole **3148 / 3148**; `tsc` / `oxlint` 0 / 0; harness **26 / 26 killable killed**, one
equivalent (a 401's state, which the session boundary never lets render), canary live; per-case 26 / 28.

## Next

**T95 — createRoleTemplate** (`tasks.md:167`).
