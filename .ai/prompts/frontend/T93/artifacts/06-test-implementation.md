<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T93 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_createRole_matchesRoleMatrix.test.tsx`: **31 cases**.

| AC | Cases |
|---|---|
| AC1 | ADMIN sees the section before any lookup, nothing sent; its name field is not the lookup's (labels differ); COMPLIANCE none, nothing sent |
| AC2 | the step names the role and "cannot be undone", focus on Cancel, the snapshot is sent unchanged by later typing (body asserted); trimmed, blank description omitted; Cancel → focus; Enter in each field (×2) |
| AC3 | 201 → line in the CATALOGUE's region, focused; both fields cleared |
| AC4 | 409/403/400/500/transport (×5): lines, fields kept |
| AC5 | name refusals (×9) with only the name marked; 64 chars and a padded name pass; description: 128 emoji refused, 255 and 127 emoji pass (the measured UTF-16 count); both refused at once |
| AC6 | busy, opens nothing, then frees; a held lookup action does not block it; its held request does not block a lookup action; no key leak; `tasks.md` |

The body is read from the recorded `Request` (`clone().text()`), so what is SENT is asserted, not what was typed.

## 2 · Gates

Named **31 / 31**; whole **3120 / 3120**, 77 files; `tsc` 0; `oxlint` 0.
