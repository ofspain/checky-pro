<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T82 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN: `adminGetAccount`; COMPLIANCE: not; others: no admin area; each operation its own named test | `requirements.md:89-98` |
| D-033 | ADMIN may see another account's status; L4 does not extend here | `design.md:21-26` |
| L6 | Generated client only | `design.md` |
| L11 | Busy state, announced outcomes, focus kept | `design.md` |
| R20 | No PII off the token (unaffected: this is a response body) | `requirements.md:67` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **Role matrix:** the lookup is offered iff the token's roles include ADMIN; COMPLIANCE sees the admin area without it |
| AC2 | A well-formed UUID sends exactly one `GET /admin/accounts/{uuid}` with the bearer; a malformed one sends nothing and says so |
| AC3 | 200: the account shown (fields per OQ-T82-1), status and verification as catalogue words, `createdAt` through `Timestamp` |
| AC4 | 404: "no account with that ID"; 403: "you no longer have access"; other/transport: failure line. No server text |
| AC5 | 401 is the session boundary's |
| AC6 | Busy while in flight; latest lookup wins; result announced; focus kept |
| AC7 | Catalogue, census, and T56's L4 pin updated **as the pin asks**: the carve-out is now live, for this one endpoint |

## 3 · Open questions

| # | |
|---|---|
| OQ-T82-1 | Show the **email**? Proposal: **yes** — the operator looked the account up by an opaque UUID and needs to know whose it is; it is the same RBAC-gated response D-033 accepted. Flag for the owner |
| OQ-T82-2 | 404 is undocumented in `auth.yaml` (cf. OQ-T79-2) |
| OQ-T82-3 | Malformed UUID → 500 (cf. OQ-T79-3); the SPA prevents it client-side |
