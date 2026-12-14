<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T91 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T91): ADMIN assigns a role template on the lookup (assignRoleTemplate, R27)
```

## Commit message

```
A second field, "Template name", with Assign template: templates are a
different namespace from roles, so their own field, step, lines and
refusal. The 409 for a template holding ADMIN on an account without an
authenticator app is atomic (measured), so its line says nothing was
assigned. isRoleAction() replaces the 204/re-read chains.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **28 / 28**; whole **3061 / 3061**; `tsc` / `oxlint` 0 / 0; harness **27 / 27 killable killed**, two
equivalent, canary live; per-case 27 / 28.

## Next

**T92 — removeRoleTemplate** (`tasks.md:164`).
