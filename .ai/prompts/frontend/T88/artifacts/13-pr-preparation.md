<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T88 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T88): ADMIN sees an account's effective roles (getEffectiveRoles, R27)
```

## Commit message

```
The lookup's result gains a Roles row, read after the lookup's 200 and only
then: the server answers an unknown account with 200 [], so an empty list
means "no roles" only once the account is proven. Names are the server's,
sorted, shown as text. Roles have their own counter, so a later lookup
discards a reply still on its way while a confirmed action does not - no
action changes roles.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **24 / 24**; whole **2970 / 2970**; `tsc` / `oxlint` 0 / 0; harness **21 / 21 killable killed**, one equivalent,
two predicted survivors (row 19 rerun twice for Phase 11: survived), canary live; per-case 23 / 24.

## Next

**T89 — assignRole** (`tasks.md:161`).
