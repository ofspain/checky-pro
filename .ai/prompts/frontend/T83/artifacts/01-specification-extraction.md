<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T83 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN: `adminDeleteAccount`; COMPLIANCE: not; others: no admin area; each operation its own named test | `requirements.md:89-97` |
| D-033 | The ADMIN-only status view is a deliberate disclosure; L4 does not extend to it. Delete's 200 body is that same `AccountResponse` | `design.md:21-26` |
| L6 | Generated client only | `design.md` |
| L11 | Busy state, announced outcomes, focus kept | `design.md` |
| R26 (precedent only) | Revoking an API key requires confirmation. **Not** cited by T83 | `requirements.md:87` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **Role matrix:** Delete is offered iff the roles include ADMIN, on an account the lookup has shown. COMPLIANCE never sees it (it sees no lookup at all, T82) |
| AC2 | Delete sends exactly one `DELETE /admin/accounts/{uuid}` for **the shown account's** `accountUuid`, never the field's current text |
| AC3 | 200: the shown account is replaced by the returned state (status word "Deleted"); announced |
| AC4 | 404, 403, 409, other, transport: each its own catalogue line naming the UUID; no server text. 401: the boundary's |
| AC5 | Busy while in flight; no second request from a second press; a lookup started meanwhile supersedes it (T82's generation) |
| AC6 | Catalogue, client census (a `DELETE` row), and T56's L4 pin widened to **one module, one path, two methods** |

## 3 · Open questions

| # | |
|---|---|
| OQ-T83-1 | **Confirm before deleting?** R27 is silent; the action is terminal. Proposal: **yes**, T79's pattern (focus to Cancel; Enter twice deletes nothing). Owner/Kimi to challenge |
| OQ-T83-2 | **Offer Delete on an already-`DELETED` account?** Proposal: no; the 409 line still covers the race |
| OQ-T83-3 | **Self-deletion.** The server allows it. The SPA cannot refuse it without a new token decode; proposal: no client gate, record for the backend |
| OQ-T83-4 | **Backend, not this task:** a deleted account's unexpired access token keeps working, an ADMIN's included (measured). Stateless JWTs; record for the auth service |
| OQ-T83-5 | 404 and 409 are undocumented in `auth.yaml` (cf. OQ-T82-2); malformed UUID → 500 (cf. OQ-T82-3, unreachable: the delete target is always a looked-up UUID) |
