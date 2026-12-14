<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T95 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T95): ADMIN creates a role template (createRoleTemplate, R27)
```

## Commit message

```
A template is made from roles chosen by checkbox under the role list, never
typed: a typed name 404s on case, padding or a typo. Confirmed first, since
nothing changes or removes a template. A 404 means the list and the server
disagree, so the roles are read again. Two older suites that count elements
on ADMIN's whole screen count the new section's region and fields.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **41 / 41**; whole **3189 / 3189**; `tsc` / `oxlint` 0 / 0; harness **40 / 40 killable killed**, two equivalent
(a redundant sort; a 401's state), canary live; per-case 38 / 41.

## Next

**T96 — listRoleTemplates** (`tasks.md:168`).
