<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T89 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN is offered `assignRole`; COMPLIANCE is not; its own named test | `requirements.md:89-97`, contract `[ADMIN]` |
| T83 D3-D6 | an admin change is confirmed first; Cancel returns focus; one in flight; the outcome is announced and focused | T83 freeze |
| L4, L6, L11 | as before | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: on a shown account, a role-name field and an "Assign role" button. COMPLIANCE: nothing |
| AC2 | Assign opens a step naming the **role and the account**; Confirm sends `POST …/{A}/roles/{name}` for the **shown** account and the name as **snapshotted** at Assign; Cancel sends nothing and returns focus |
| AC3 | 204 → a line that is true whether or not the role was already held; the Roles row re-read (Loading, then the new list) |
| AC4 | 404 → "no role named X"; 409 → the role needs two-step sign-in on that account; 403; other/transport → may-not-have; server text never shown |
| AC5 | One in flight; a new lookup supersedes it (its late line never names B); the name is sent exactly, never re-cased |
| AC6 | Census from failures; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T89-1** | **A typed name**, not a picker: T94 (`listRoles`) is not built and custom roles (T93) make the set open. T94 can turn the field into a choice later. The name is trimmed, never re-cased (the server is case-sensitive) |
| **OQ-T89-2** | Copy that survives idempotence: success "Account {{accountUuid}} holds the role {{roleName}}." (not "was given"); 409 "The role {{roleName}} needs two-step sign-in set up on account {{accountUuid}} first." |
| **OQ-T89-3** | Offered on every shown state **except DELETED**, though the server accepts it: giving roles to a deleted account is never what an ADMIN means. Recorded for the backend (the server should refuse) |
| OQ-T89-4 | An empty name: Assign refused locally with "Enter a role name.", nothing sent |
| OQ-T89-5 | FU-T89-1 (backend): unknown account → 500; unreachable from the lookup (it proved the account), shown as may-not-have if a race reaches it |
