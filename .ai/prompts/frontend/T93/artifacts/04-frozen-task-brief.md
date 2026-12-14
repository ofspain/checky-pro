<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T93 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-14).

## 0 · Kimi's findings, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | 409/403/400 not in the contract; "untestable" | 00 §2 measured each | **Rejected, the fifth time**: measured live, branched on status; **FU-T89-2 widened** to `createRole` |
| 2.2 | export `isSendableRoleName`; FU-T93-1 | — | Agreed (D2) |
| 2.3 | the description limit "does not appear to be documented"; count **code points** | `auth.yaml:884` **`maxLength: 255`**; measured now: 127 emoji (254 UTF-16 units) → 201, **128 emoji (256 units, 128 code points) → 400**; names likewise (32 emoji 201, 33 → 400) | **Wrong twice**: it is documented, and the server counts **UTF-16 units**, which is JavaScript's `.length`; counting code points would let 128 emoji through to a 400. Pinned (D3): `.length <= 255` after trim; 255 allowed |
| 2.4 | the "cannot be deleted" warning depends on no delete endpoint | — | Agreed: a comment on the key cites the measurement (D5) |
| 2.5 | its own guard, independent of the lookup | — | Agreed (D1) |
| 2.6, 2.9, 2.10 | fields cleared only on 201; blank = empty after trim; snapshot both fields | — | Agreed (D3, D4, AC2-AC4) |
| 2.7 | census targets | — | As 02 |
| 2.8 | tab order; focus to the outcome line | — | DOM order is the tab order: lookup, then this section. Focus to the line (AC3) |
| 2.11 | COMPLIANCE sees none, sends nothing | — | AC1 already said so |

## 1 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `features/admin/RoleCatalogue.tsx`, rendered by `AdminScreen` for ADMIN after `AccountLookup`. Its own state and `inFlight` ref: it neither blocks nor is blocked by the lookup's actions (different resource) |
| **D2** | `isSendableRoleName` exported from `AccountLookup.tsx` and applied to the TRIMMED name: every role the SPA creates is one T89-T92 can send. The server's looser set is **FU-T93-1** |
| **D3** | Description trimmed; blank after trim → omitted from the body; over 255 UTF-16 units → refused locally |
| **D4** | Create role snapshots `{name, description}` and opens a step; Confirm sends the snapshot; Cancel returns focus to Create role. 201 → both fields cleared; any other outcome keeps them |
| **D5** | Copy: intro "Create a role that accounts can then be given."; labels "Role name", "Description (optional)"; action "Create role"; step "Create the role {{roleName}}? A role cannot be deleted once it exists."; confirm "Create"; cancel "Cancel"; submitting "Creating the role…"; succeeded "Role {{roleName}} was created."; conflict "A role named {{roleName}} already exists."; forbidden "You do not have access to create roles."; failed "Role {{roleName}} may not have been created."; name refused "Enter a role name the server can take."; description refused "Enter a description of at most 255 characters." |
| **D6** | A literal streamed `POST '/admin/roles'` (non-reader): 201 success; 409 conflict; 403 forbidden; 401 renders nothing (the session boundary's); anything else and transport → failed |

## 2 · Acceptance criteria (frozen)

| AC | Criterion |
|---|---|
| **AC1** | ADMIN: the section, fields and Create role; COMPLIANCE: none of it, no request |
| **AC2** | Snapshot of both fields; the step names the role and says it cannot be deleted; focus on Cancel; Confirm sends `{name}` or `{name, description}`, trimmed; Cancel → focus to Create role; Enter in either field opens the step |
| **AC3** | 201 → line, announced and focused; both fields cleared |
| **AC4** | 409, 403, 400, 500, transport → lines; fields kept; no server text |
| **AC5** | Refused locally, nothing sent: T89's name set after trim; a description over 255 units (255 allowed) |
| **AC6** | One in flight (Create role busy, opens nothing); a lookup action in flight does not block it; no key leak; `tasks.md` |
