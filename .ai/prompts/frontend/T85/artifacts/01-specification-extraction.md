<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T85 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN and COMPLIANCE: `adminSuspendAccount`; each operation its own named test | `requirements.md:89-97` |
| D-033 | The status view is ADMIN-only; L4 does not extend to it | `design.md:21-26` |
| **OQ-T84-4 (owner)** | COMPLIANCE acts through an ID-only form and never sees account details | T84 09 §3; decided 2026-12-13 |
| L4 | Uniform copy, no account state shown outside the carve-out | `design.md` |
| L6, L11 | Generated client; busy, announced, focus | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **Matrix:** ADMIN: Suspend on the lookup result for `ACTIVE`/`LOCKED`/`PENDING_VERIFICATION`. COMPLIANCE: the ID form with Suspend, and still no lookup. Neither elsewhere |
| AC2 | ADMIN: sends `POST …/{shown}/suspend`; the 200 replaces the shown account |
| AC3 | COMPLIANCE: validates the ID (T82's rule), confirms, sends `POST …/{id}/suspend`; the 200 renders **one line naming the ID and nothing from the body** |
| AC4 | 404, 403, 409, other, transport: lines naming the ID, no server text. For COMPLIANCE, no line names a state the body carried |
| AC5 | Busy, one action at a time, superseded requests render nothing (both surfaces) |
| AC6 | Census: client census rows; T56 pin admits exactly two modules; T28's D-033 control still proves the lookup ADMIN-only |

## 3 · Open questions

| # | |
|---|---|
| OQ-T85-1 | **COMPLIANCE's 409 copy.** "Account X could not be suspended in its current state." (says no state). Proposal: yes |
| OQ-T85-2 | Share code between the lookup's actions and the form: extract the step/guard/outcome into a hook or component under `features/admin/`. Proposal: yes, T84's tests unchanged |
| OQ-T85-3 | COMPLIANCE can probe IDs for existence (404). Server behaviour; recorded |
