<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T89 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T89 — assignRole (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | the post-204 re-read must be a NEW roles generation, or the lookup's own roles read still in flight can land after it with the old list | `loadRoles` captures `rolesGeneration` without bumping it | **Correct (the blocker that stands).** Frozen: `loadRoles` **takes** a new generation each time it is called (D6). Its §2.1 "the second may be ignored" is wrong (both pass the guard), but the race is real |
| 2.2 | 404/409 are "invented", absent from `auth.yaml`; "do not freeze" | 00 §2 | **Wrong.** All four statuses were **measured live** (00 §2), as T83-T87's undocumented 404/409 were. The code branches on `response.status`, which the client gives for every status. `contracts/**` is out of scope. Recorded: **FU-T89-2**, the contract should list 404, 409 |
| 2.3 | path encoding unverified | `openapi-fetch` 0.17.0 `index.mjs:472`: primitives go through `encodeURIComponent`. **Measured server**: `a%2Fb` → **400 HTML**; `50%25`, `..`, `%2E%2E` → **401**; `A%20B`, `%C3%A9`, `COMPLIANCE%20` → clean 404 | **Understated.** A 401 makes the session boundary **sign the ADMIN out** for typing `50%`. Frozen: such names are refused locally, nothing sent (D3) |
| 2.4 | which control is focused | T83 D3 | Field on the result, step read-only, **focus on Cancel** (D2) |
| 2.5, 2.9 | when the name is captured | — | At **Assign**, trimmed; the step, the POST and every line use that snapshot (D2) |
| 2.6 | separate machine, or extend `ActionName` | `AccountLookup.tsx:28-90` | **Extend**: `'assignRole'` joins `ActionName` and reuses the guard, step, focus and outcome; the snapshot name sits beside it. Its §2.6 preference for (b) would duplicate the one-in-flight guard, so two machines could each think nothing was in flight |
| 2.7 | must **not** use `parseAs: 'stream'` | client census `:365`: **every non-reader must stream** | **Wrong.** It streams and reads nothing; a 204 has nothing to read |
| 2.8 | old roles shown during the POST | — | Correct, accepted (D6) |
| 2.10 | census rows | — | Correct: `non-reader` / `streams: true`; T56 gains `…/roles/{roleName}` |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `ActionName` gains `'assignRole'`; `OFFERED.assignRole = status !== 'DELETED'` (OQ-T89-3; the server accepts it, the SPA does not offer it). It is **not** in the button row: it sits under the field list with its own **role name** `TextField` and "Assign role" button |
| **D2** | Assign: trim the field; if valid (D3), snapshot `{roleName}` and open T83's step (focus Cancel) reading "Account {{accountUuid}} will hold the role {{roleName}}." Confirm sends the snapshot; editing the field changes nothing already open |
| **D3** | Refused locally, nothing sent, line "Enter a role name the server can take." when the trimmed name is empty, longer than 64 (the server's own limit), contains `/`, `\`, `%` or `;`, or is `.` or `..` (each measured or stated at implementation) |
| **D4** | `POST '/admin/accounts/{accountUuid}/roles/{roleName}'`, a literal, `parseAs: 'stream'`, body never read. `204` → succeeded; `404` → no such role; `409` → needs two-step sign-in; `403`; `401` → nothing (boundary); other/transport → may-not-have |
| **D5** | Copy, true under idempotence: succeeded "Account {{accountUuid}} holds the role {{roleName}}."; notFound "There is no role named {{roleName}}."; conflict "The role {{roleName}} needs two-step sign-in set up on account {{accountUuid}} first."; forbidden, failed ("… may not hold the role …"), submitting, confirm/cancel words; label "Role name", action "Assign role" |
| **D6** | On 204: `loadRoles(target)`, which **bumps** `rolesGeneration` itself before capturing it (Kimi 2.1), so any earlier read is discarded. The row keeps its old value until the 204. A new lookup still supersedes the POST (`generation`) and the re-read (`rolesGeneration`) |
| **D7** | Each lookup clears the role-name field: a name typed for A must not wait beside B |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: field + Assign on every shown state but DELETED; COMPLIANCE: none |
| **AC2** | Step names role and account; Confirm sends the snapshot to the shown account; field edits after Assign change nothing; Cancel sends nothing, returns focus to Assign |
| **AC3** | 204 → the holds line, announced and focused; the Roles row re-read (Loading, then the new list); the lookup's late old list never overwrites it |
| **AC4** | 404, 409, 403, 500, transport → their lines; server text never shown |
| **AC5** | D3's refusals send nothing; a space or é is sent encoded; the name is never re-cased |
| **AC6** | One in flight with the other actions; a new lookup supersedes it and clears the field; census; `tasks.md` |
