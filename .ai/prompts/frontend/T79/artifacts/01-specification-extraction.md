<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T79 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| **R26** | *"WHEN a user revokes an API key, THEN the SPA SHALL require confirmation and then call `DELETE /api-keys/{keyUuid}`."* | `requirements.md:87` |
| L11 | Accessible names, focus management, keyboard operation, catalogue words | `design.md` |
| contract | `DELETE` → 204, idempotent; **404 undocumented** (measured) | `auth.yaml:393-406` |

**U2 resolved by the task split:** T79 owns *the confirmation step* (nothing is sent without it; cancelling sends
nothing; the step names the key it will revoke). T80 owns *what confirming sends and what happens after* (the
`DELETE`, its outcomes, the refresh). T79 still wires the confirm button to a `DELETE`, because a confirmation
that does nothing is not a step; its suite asserts only the gating, and T80's suite owns the request.

## 2 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | Each **active** key has a Revoke control whose accessible name includes the key's name; revoked keys have none | R26, L11 |
| AC2 | Activating Revoke sends **nothing** and shows a confirmation that names the key (its name and prefix) | R26 |
| AC3 | Cancel closes the confirmation, sends nothing, and returns focus to that key's Revoke | R26, L11 |
| AC4 | Only the confirm action sends; one `DELETE` per confirmation, for the key the confirmation named | R26 (T80 owns the details) |
| AC5 | One confirmation open at a time; opening another replaces the first | U6 |
| AC6 | Keyboard: every step reachable and operable; focus moves into the confirmation when it opens | L11 |
| AC7 | Catalogue words; census rows | — |

## 3 · Open questions

| # | |
|---|---|
| OQ-T79-1 | Inline confirmation vs modal dialog (U1). Proposal: **inline**, inside the key's entry |
| OQ-T79-2 | The undocumented 404 (contract gap, recorded for T80) |
| OQ-T79-3 | The 500 on a malformed UUID (backend defect, recorded; unreachable from the SPA) |
