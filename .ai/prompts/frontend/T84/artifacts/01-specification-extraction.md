<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T84 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN: `adminActivateAccount`; COMPLIANCE: not; each operation its own named test | `requirements.md:89-97` |
| D-033 | ADMIN-only status view; L4 does not extend to it | `design.md:21-26` |
| D-024 (backend) | Activation is an ADMIN, audited stand-in for email verification | `auth-decisions.md:204` |
| L6, L11 | Generated client; busy, announced outcomes, focus kept | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | Activate is offered iff ADMIN and the shown account is `PENDING_VERIFICATION`. COMPLIANCE: no lookup, no Activate (T82/T83) |
| AC2 | It sends exactly one `POST /admin/accounts/{uuid}/activate` for **the shown account** |
| AC3 | 200: the returned state replaces the shown one (status Active, email Verified); announced and focused |
| AC4 | 404, 403, 409, other, transport: own lines naming the UUID; no server text; result cleared. 401: boundary |
| AC5 | Busy; second press ignored; a lookup supersedes it; it and Delete never run at once |
| AC6 | Catalogue; client census `POST` row; T56 pin widened to two paths, three methods |

## 3 · Open questions

| # | |
|---|---|
| OQ-T84-1 | **Confirm before activating?** Proposal: **yes**, T79's step, message saying it marks the email verified without the user confirming it. Kimi to challenge |
| OQ-T84-2 | **Generalise T83's action machinery** (one step/in-flight/outcome for "the shown account's action", keyed by action) or duplicate it? Proposal: **generalise**, now, behind T83's suite (which must stay green unchanged) |
| OQ-T84-3 | 409 copy: "Account X is no longer waiting for verification." (any non-pending state), not "already active" |
| OQ-T84-4 | **Ahead:** COMPLIANCE's own actions (T85-T87) without the ADMIN-only lookup. Not this task's; recorded so T84's shape does not foreclose it |
