<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T83 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | `AccountLookup.tsx`: delete state (`confirmingDelete`, `deleting`, `deleteOutcome`, in-flight ref, three refs); two focus effects (Cancel on open, outcome on set) | D3, D6 |
| 2 | `submit()` clears the step, the outcome and busy after bumping the generation | D4 |
| 3 | `confirmDelete(target)`: in-flight guard, bump + capture generation, close step, focus Delete, busy; `DELETE` streamed; 200 → `clone().json()` → `sameAccount` or clear; 401 nothing; 404/403/409/else/transport → line, result cleared. Settle clears the ref first, then checks the generation | D2, D4, D5, D8 |
| 4 | Render: busy line and outcome `FocusHolder` in the `StatusRegion`; Delete (+ inline step) under the `FieldList` when `status === 'result'` and not `DELETED` | D1, D3, D6 |
| 5 | Catalogue: ten `admin.delete*` keys | D7 |
| 6 | Census from their own failures: client census `DELETE` row; key-set pin; T28 copy rows ×4 and one state gate; T56 pin per D10 | D10, AC8 |
| 7 | Named suite, AC1-AC8 | — |
