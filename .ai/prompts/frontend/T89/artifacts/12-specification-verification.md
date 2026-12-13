<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T89 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §4.3 39 / 40, 0 disagreements, 37 predicted | harness as committed (row 41 strengthened in Phase 7) | **Consistent**; no run output committed |
| §4.2, §6 row 37 "a 401 **roles/assign** read" | row 37's anchor is the shared `settle` | Half right: it is the assign POST's 401 (OQ-T85-4) |
| §3 AC1 **3**, AC5 **4** | instances | **6** and **12**, repeated from its Phase 8 |
| §5.1-5.5 | suite | **Correct** |

## 1 · The task, clause by clause

> **89. assignRole.** Verifies `adminOperation_assignRole_matchesRoleMatrix`. Cites R27. — `tasks.md:161`

| Clause (R27 + contract `[ADMIN]`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `assignRole` | the field and Assign on the lookup; rows 1-40 | **MET** |
| COMPLIANCE is not | no lookup, so no field; row 41 | **MET** |
| Its own named test | 35 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `POST …/roles/{roleName}`, confirmed | live: 204 idempotent; 404 unknown role; 409 MERCHANT/ADMIN without TOTP; COMPLIANCE 403 | AC1-AC6 ×35 |
| Session safety | names the server would answer 401 are never sent | live: `%`, `;`, `.`, `..` → 401; `/`, `\` → 400 | AC5 |
| T88 row stays true | the re-read takes a new generation | row 12 | AC3 |

## 3 · Carried

OQ-T89-3, FU-T89-1, FU-T89-2 (backend/contract); OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **3005 / 3005**, 73 files.

## 5 · Verdict

**PASS.**
