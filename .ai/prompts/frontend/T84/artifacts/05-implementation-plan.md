<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T84 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | Replace T83's delete-only state with action-keyed state; the ref guards, `busyAction` renders | D1, D5 |
| 2 | Tables: `ACTION_ORDER` (activate, delete), `OFFERED` predicates, `KEYS` (delete's = T83's ten), `MESSAGE_ID` | D2, D4 |
| 3 | `confirmAction(name, target)`: T83's settle shared; one **literal** call per action | D3 |
| 4 | Render: one button per offered action, one step, busy line and outcome holder from the tables | D2, D5 |
| 5 | Catalogue: ten `admin.activate*` keys | D6 |
| 6 | Census from failures: client census `POST`; key set; T28 gate rows; T56 pin (two paths, three methods); sign-out module-scope excuse | D7 |
| 7 | T83's suite: **no edit**, must stay green | AC8 |
| 8 | Named suite AC1-AC8 | — |
