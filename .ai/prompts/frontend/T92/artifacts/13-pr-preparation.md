<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T92 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T92): ADMIN removes a role template on the lookup (removeRoleTemplate, R27)
```

## Commit message

```
Remove template sits beside Assign template on T91's field, with its own
gate; Enter stays Assign. A role also held directly or through another
template survives the 204 (measured), so the step says so and the Roles
row is re-read. No self-ADMIN guard in the SPA (R20; FU-T90-1).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **28 / 28**; whole **3089 / 3089**; `tsc` / `oxlint` 0 / 0; harness **23 / 23 killable killed**, three
equivalent, canary live; per-case 27 / 28.

## Next

**T93 — createRole** (`tasks.md:165`).
