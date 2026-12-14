<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T90 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict **accept, no change**. Its run (22 / 24, two equivalents, 0 disagreements) is consistent with the harness as
committed; it committed no run output. Its manifest repeats its Phase 8 counts (rows sum to 21 of 28). Nothing else to
correct.

## 1 · The task, clause by clause

> **90. removeRole.** Verifies `adminOperation_removeRole_matchesRoleMatrix`. Cites R27. — `tasks.md:162`

| Clause (R27 + contract `[ADMIN]`) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `removeRole` | Remove beside Assign, its own gate; rows 1-22 | **MET** |
| COMPLIANCE is not | no lookup; row 24 | **MET** |
| Its own named test | 28 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | streamed `DELETE …/roles/{roleName}`, confirmed | live: 204 idempotent; template-held survives; 404 unknown role; COMPLIANCE 403 | AC1-AC6 ×28 |
| R20 | no claim read off a token: the self-ADMIN check is the server's | T30 green | inherited |

## 3 · Carried

FU-T90-1 (owner), FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **3033 / 3033**, 74 files.

## 5 · Verdict

**PASS.**
