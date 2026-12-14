<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T96 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T96): ADMIN sees every role template (listRoleTemplates, R27)
```

## Commit message

```
"All templates" beside the form that creates them: read on arrival and
after a create that may have changed it, validated, every template and
each template's roles sorted in code-unit order (the server's role order
changes between identical requests), descriptions or None, padded names
marked. Eight older suites answer the read apart; none of their
assertions changed.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **33 / 33**; whole **3222 / 3222**; `tsc` / `oxlint` 0 / 0; harness **35 / 35 killable killed**, one
equivalent, canary live, 0 disagreements; per-case 31 / 33.

## Next

**T97 — listAuditEvents** (`tasks.md:169`).
