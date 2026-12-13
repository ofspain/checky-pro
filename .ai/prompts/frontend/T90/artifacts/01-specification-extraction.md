<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T90 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN is offered `removeRole`; COMPLIANCE is not; its own named test | `requirements.md:89-97`, contract `[ADMIN]` |
| T83 D3-D6, T89 D2-D7 | confirmed step, snapshot, focus, one in flight, refusals, re-read | freezes |
| L4, L6, L11 | as before | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: a "Remove role" button beside Assign, using the same field. COMPLIANCE: nothing |
| AC2 | Snapshot at Remove; the step names role and account and says a template-held role stays; Confirm sends `DELETE …/{A}/roles/{name}`; Cancel |
| AC3 | 204 → a line true under idempotence and templates; the Roles row re-read |
| AC4 | 404, 403, other/transport → their lines (re-read on the last two) |
| AC5 | T89's refusals; plus removing **ADMIN from the signed-in account itself** is refused locally |
| AC6 | One in flight with every action; a lookup supersedes; census; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T90-1** | **The shared field**, a second button, not a Remove per listed name: the row shows **effective** roles, and a name held through a template cannot be removed here (measured: 204, still held). A per-name Remove would offer an action that visibly does nothing |
| **OQ-T90-2** | **Refuse removing ADMIN from yourself** (the token's `sub` equals the shown account): "You cannot remove ADMIN from your own account here." The server allows it; done by the last administrator it leaves nobody able to administer. Backend item FU-T90-1: the server should refuse removing the last ADMIN |
| OQ-T90-3 | Offered wherever Assign is (not on DELETED), because they share the field |
| OQ-T90-4 | Copy: success "Account {{accountUuid}} no longer holds the role {{roleName}} directly." (true when nothing changed); step adds "A role held through a template stays." |
