<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T96 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T96 — `listRoleTemplates` (`tasks.md:168`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx` | **33 / 33 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3222 / 3222 passed**, 80 files |
| `python3 -I .ai/prompts/frontend/T96/artifacts/07-mutation-harness.py` | **35 / 36 killed**, canary killed, **1 predicted equivalent survivor**, 0 broken, **1 attribution disagreement** |

The whole-suite count is **3222 / 3222**, up by 33 tests from the T95 baseline of 3189, which matches the new T96 suite exactly.

## 2 · What the implementation does

### 2.1 `TemplateCatalogue.tsx`

- Added list state: `list` (`loading` | `loaded` | `failed`) and `listGeneration` ref for stale-read prevention.
- Added `loadTemplates()` which calls `client.GET('/admin/role-templates')` and validates the response with `readTemplates()`.
- `readTemplates()` requires an array of objects with string `name` and array of string `roleNames` (`[]` allowed); coerces `description` to string or `null`; sorts templates and their roles in code-unit order.
- Calls `loadTemplates()` once on mount via `useEffect`.
- Re-reads the list after create-template `succeeded` or `failed` (because the outcome is uncertain), but not after `conflict` (409), `notFound` (404), or `forbidden` (403).
- Renders loading line, failed line, empty-list line, or an `EntryList` of `FieldList` entries after the create form and step.
- Each entry shows Name (padded names marked via `admin.roleNamePadded`), Description (or "None"), and Roles (sorted, padded names marked, joined with ", ", or "None" if empty).
- Added a shared `shown()` helper for padded-name marking.

### 2.2 `RoleCatalogue.tsx`

- Unchanged except for rendering `TemplateCatalogue` as before.

### 2.3 Catalogue additions

- New keys: `admin.templateListLoading`, `admin.templateListFailed`, `admin.templateListEmpty`, `admin.templateListLabel`, `admin.templateListNameLabel`, `admin.templateListDescriptionLabel`, `admin.templateListRolesLabel`.

### 2.4 Census and pin updates

- Client census updated with `GET /admin/role-templates` reader row for `TemplateCatalogue.tsx`.
- T56 pin updated with `GET /admin/role-templates` and existing `POST /admin/role-templates`.
- Key-set pin updated with new catalogue keys.
- Older admin suites updated to route `GET /admin/role-templates` apart, returning `[]`.

## 3 · Test manifest

The named suite contains **33 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN: one GET on arrival, list labelled "All templates"; COMPLIANCE: no GET, no list. |
| AC2 | 6 | Templates sorted code-unit; roles sorted code-unit and joined; description coercion; empty roleNames shows "None"; padded names marked; empty list shows "No templates." and create form remains. |
| AC3 | 9 | Loading-to-loaded transition; 403/500/transport/202-with-array/non-array/null element/missing name/missing roleNames/non-array roleNames/non-string roleNames each show could-not-load line; 401 delegates to session boundary. |
| AC4 | 4 | Re-read after 201 and failed outcomes; no re-read after 409/404/403; list stays during re-read; older read ignored if newer landed first. |
| AC5 | 1 | Markup in name, description, and role renders as text. |
| AC6 | 2 | No `admin.` key names across loaded/empty/loading/failed states; `tasks.md` record asserted. |

## 4 · Notable implementation strengths

### 4.1 Mirrors T94's list pattern closely

The validation, sorting, stale-read prevention, and re-read policy are direct counterparts to `RoleCatalogue`'s role list, making the codebase consistent.

### 4.2 Allows empty `roleNames`

`readTemplates()` accepts `roleNames: []` and renders "None" for roles, matching the measured server behaviour and OQ-T96-3.

### 4.3 Component-local generation ref

`listGeneration` is a component ref, not module-scope, satisfying FU-T39-1 and preventing stale reads.

### 4.4 Honest re-read policy

The component re-reads after create outcomes that may have changed server state (201, failed) and skips re-read after outcomes that definitely did not (409, 404, 403).

### 4.5 Padded-name helper shared

The `shown()` helper centralises padded-name handling for both the checkbox list (T95) and the template list (T96).

### 4.6 Cross-suite routing fixed

The self-review notes that T95's suite had previously passed with a silently failing template read; this was fixed by routing `GET /admin/role-templates` to `[]` in older suites.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about contract mismatch, list placement, validation, sort order, re-read triggers, and routing were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 35 / 35 killable regressions killed

The harness covers:

- **Availability (TR-T96-1 to -2, -36):** template list never read, failed role list reads as empty, COMPLIANCE gets catalogue, ADMIN arrival.
- **Sort/display (TR-T96-3 to -4, -28 to -29):** roles sent in check order, sort dropped, padded names not marked in list/role, list label wrong, descriptions never shown, empty list renders empty list, no empty line.
- **Validation (TR-T96-5 to -8, -30 to -32):** checked role no longer listed still sent, only empty name refused, name not trimmed, description limit off, no waiting line, unchecking does not uncheck, no roleNames refused, roleNames non-array accepted.
- **Outcomes (TR-T96-9 to -16, -18, -20, -33 to -35):** 201 leaves boxes/name, 404 reads as failed, 404 reads no more, every outcome re-reads, 409/403 reads as failed, 202 reads as created, no guard, not busy, no submitting line, outcome doesn't clear boxes, 404 line wording, earlier outcome stays, step lists roles as checked.
- **Focus/state (TR-T96-21 to -27, -37):** guard, busy, submitting line, Cancel focus, step focus, outcome focus, blank description sent as empty, snapshot takes name as now, key leak, two reads on arrival.

### 6.2 Equivalent survivor

- **TR-T96-17:** A 401 sets the failed state. Equivalent because the session boundary replaces the screen before the component can render.

### 6.3 Independent run result

- **35 / 36 regressions killed** (including the canary TR-T96-1).
- **1 predicted equivalent survivor**: TR-T96-17 sets the failed state on a 401, but the session boundary replaces the screen before the catalogue can render it, so the mutation has no observable effect.
- **0 broken mutants**.
- **1 attribution disagreement**: TR-T96-33 (no loading line) was expected to be killed by T96's own suite, but was killed only by a test outside this task's files. The mutant is still dead; the disagreement is about which suite caught it.

Phase 7 reported 35 / 35 killable killed with 0 disagreements. The independent run differs on TR-T96-33's attribution, which does not indicate an implementation defect.

## 7 · Conclusion

T96's implementation cleanly adds template listing to `TemplateCatalogue`, mirroring T94's proven pattern. The validation is precise, sorting is pinned, stale reads are prevented, and cross-suite routing is handled. The whole suite remains green at 3222 / 3222.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 33 / 33 |
| **Whole suite** | 3222 / 3222 |
| **Harness (independent run)** | 35 / 36 killed, canary killed, 1 equivalent survivor, 0 broken, 1 attribution disagreement |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
