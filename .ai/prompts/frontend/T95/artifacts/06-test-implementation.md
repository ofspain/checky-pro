<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T95 · Phase 6 — Test Implementation

`adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx`: **40 cases**. `GET /admin/roles` is NOT routed
apart here, unlike T89-T94's suites: the roles offered are the subject, so every read is counted.

| AC | Cases | What |
|---|---|---|
| AC1 offered | 4 | ADMIN: fields, boxes in the list's order (mixed case, unsorted input), none checked, nothing sent; COMPLIANCE: nothing; a padded role marked and sent as it is; a role holding markup is text |
| AC2 step | 5 | message pinned; roles listed code-unit sorted; focus on Cancel; the body (trimmed name, sorted roles, no blank description); a trimmed description; the snapshot outlives edits; Cancel |
| AC3 201 | 1 | announced and focused in the THIRD region; all cleared; no role re-read |
| AC4 others | 10 | 409, 403, 400, 500, **202**, transport (6, everything kept, no server text, no re-read); 404 (re-read, checks on roles still listed kept); 401 (the boundary's outcome asserted, not an absence); in flight; a role create in flight does not block it |
| AC5 refusals | 13 | nine unsendable names; 64 and a trimmed name pass; description 256 vs 254 units; no role; checked-then-unchecked; all three at once, then corrected |
| AC6 nothing to choose | 4 | loading (waiting line, refused, then boxes); failed; empty; a role created meanwhile joins unchecked and checks survive the re-read |
| AC7 | 2 | no key leaks across states, the step and an outcome; `tasks.md` |

The 202 and 401 shapes are this project's lessons from T94 (`non-ok-bodies-and-401-absences`): a 500 body never
reaches `data`, and after a 401 only presence can be asserted.

Named **40 / 40**; whole **3188 / 3188**.
