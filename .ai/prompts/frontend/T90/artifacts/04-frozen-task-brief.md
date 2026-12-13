<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T90 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-13).

| | |
|---|---|
| **Task** | T90 — removeRole (R27) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | reading `sub` off the token breaks T30's locked scan | `profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:190-192` (`\bsub\b` forbidden), `:735` (decoders pinned to two files) | **Correct, and it stands.** R20 forbids reading claims off a token; the proposal would have needed an exception to a locked rule |
| 2.1 | the three ways out | `profile/readAccount.ts:157` is the existing `/accounts/me` reader | **Option 1 chosen: drop the client-side refusal.** Option 2 (`/accounts/me`) makes opening the step async, and needs a fail-closed answer when the read fails. And the lookup **already** lets an ADMIN suspend or delete its own account with no guard (T83, T85), so a guard on this one self-harming action would be inconsistent. The protection belongs on the server: **FU-T90-1** (owner), widened to "refuse an ADMIN removing its own ADMIN, and the last ADMIN" |
| 2.2, 2.7 | pin the step and success copy | — | Correct: D4, and a case pins both by value |
| 2.3 | 404/403 absent from the contract | measured (00 §2) | As T89: measured, branched on status; **FU-T89-2** widened to removeRole |
| 2.4 | the same refusals | — | Correct: one `openRoleStep(action)` runs the same check for both (D2) |
| 2.5 | Cancel's focus target | — | Correct, and covered by `ActionName` (D1) |
| 2.6 | census | — | Client census: a second `DELETE` row, non-reader, streamed. T56: the path set is unchanged; methods gain a `DELETE` |
| 2.8 | "you" in the refusal | — | Moot: the refusal is dropped |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `'removeRole'` joins `ActionName`, `OFFERED` (as Assign: not on DELETED), `KEYS`, `MESSAGE_ID`. A "Remove role" button beside Assign, on the same field |
| **D2** | `openAssign` becomes `openRoleStep(action)`: the same trim, refusal and snapshot for both buttons |
| **D3** | `DELETE '/admin/accounts/{accountUuid}/roles/{roleName}'`, a literal, streamed, never read. 204 → succeeded; 404 → no such role; 403; 401 → nothing; everything else (409 included, never measured) and transport → failed. Re-read on succeeded and failed, as T89 |
| **D4** | Copy: action "Remove role"; step "Account {{accountUuid}} will no longer hold the role {{roleName}} directly. A role held through a template stays."; confirm "Remove"; cancel "Cancel"; submitting "Removing the role…"; succeeded "Account {{accountUuid}} no longer holds the role {{roleName}} directly."; notFound "There is no role named {{roleName}}."; forbidden "You do not have access to remove roles from account {{accountUuid}}."; failed (and conflict) "Account {{accountUuid}} may still hold the role {{roleName}} directly." |
| **D5** | No self-ADMIN refusal in the SPA (§0); FU-T90-1 to the owner |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: Remove beside Assign on every state but DELETED; COMPLIANCE: no lookup, so none |
| **AC2** | Snapshot at Remove; the step names both and the template caveat; Confirm sends `DELETE` for the snapshot; Cancel returns focus to **Remove** (not Assign) |
| **AC3** | 204 → the directly line; the row re-read; a role still listed afterwards (template-held) is shown as the server says |
| **AC4** | 404, 403, 500, transport → their lines; re-read on the last two |
| **AC5** | T89's refusals apply to Remove |
| **AC6** | One in flight with every action, Assign included; a lookup supersedes; the two copy decisions pinned by value; census; `tasks.md` |
