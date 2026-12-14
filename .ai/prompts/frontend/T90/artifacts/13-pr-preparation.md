<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T90 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T90): ADMIN removes a direct role on the lookup (removeRole, R27)
```

## Commit message

```
Remove sits beside Assign on the same field, with its own gate. It removes
a directly-assigned role only: one held through a template survives the
same 204, so the lines say "directly" and the re-read Roles row shows what
remains. No self-ADMIN guard in the SPA: it would read a token claim, which
R20 forbids; the server owns that (FU-T90-1).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **28 / 28**; whole **3033 / 3033**; `tsc` / `oxlint` 0 / 0; harness **22 / 22 killable killed**, two
equivalent, canary live; per-case 27 / 28.

## Next

**T91 — assignRoleTemplate** (`tasks.md:163`).
