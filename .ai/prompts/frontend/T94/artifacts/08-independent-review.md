<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T94 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T94 — `listRoles` (`tasks.md:166`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listRoles_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3148 / 3148 passed**, 78 files |
| `python3 -I .ai/prompts/frontend/T94/artifacts/07-mutation-harness.py` | **26 / 27 killed**, canary killed, **1 predicted equivalent survivor**, 0 broken, 0 disagreements |

The whole-suite count is **3148 / 3148**, up by 28 tests from the T93 baseline of 3120, which matches the new T94 suite exactly.

## 2 · What the implementation does

### 2.1 `RoleCatalogue.tsx`

- Added list state: `list` (`loading` | `loaded` | `failed`) and `listGeneration` ref for stale-read prevention.
- Added `loadList()` which calls `client.GET('/admin/roles')` and validates the response with `readRoles()`.
- `readRoles()` requires an array of objects with string `name`; coerces `description` to a string or `null`.
- Sorts roles in code-unit order (JavaScript default `sort()`).
- Calls `loadList()` once on mount via `useEffect`.
- Re-reads the list after create-role `succeeded` or `failed` (because the outcome is uncertain), but not after `conflict` (409) or `forbidden` (403).
- Renders loading line, failed line, empty-list line, or an `EntryList` of `FieldList` entries.
- Padded names (where `role.name !== role.name.trim()`) are rendered via `admin.roleNamePadded` key: "“{{roleName}}” (with spaces before or after it)".
- Descriptions are shown as given, or "None" for `null`, empty string, absent, or non-string.

### 2.2 `roleName.ts`

- Unchanged. `isSendableRoleName` continues to be shared by `AccountLookup.tsx` and `RoleCatalogue.tsx`.

### 2.3 `AdminScreen.tsx`

- Unchanged; `RoleCatalogue` was already rendered for ADMIN in T93.

### 2.4 Catalogue additions

- New keys: `admin.roleListLoading`, `admin.roleListFailed`, `admin.roleListEmpty`, `admin.roleListLabel`, `admin.roleListNameLabel`, `admin.roleListDescriptionLabel`, `admin.roleNamePadded`.

### 2.5 Census and pin updates

- Client census updated with `GET /admin/roles` reader row for `RoleCatalogue.tsx`.
- T56 pin updated with `GET /admin/roles`.
- Key-set pin updated with the new catalogue keys.
- T93's arrival test updated to expect the catalogue GET on ADMIN arrival.

## 3 · Test manifest

The named suite contains **28 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN: one GET on arrival, list labelled "All roles"; COMPLIANCE: no GET, no list. |
| AC2 | 5 | Code-unit sort order pinned with mixed case; descriptions as given or "None"; padded names marked; unsendable names shown as-is; empty array shows "No roles." |
| AC3 | 8 | Loading line then list; 403/500/transport/invalid body/202/500-with-array each show failed line; 401 handled by session boundary; no server text. |
| AC4 | 4 | Re-read after 201 and failed outcomes; no re-read after 409/403; list stays during re-read; older read ignored if newer landed first. |
| AC5 | 1 | Markup in name and description renders as text. |
| AC6 | 2 | No key leaks across loaded/empty/failed states; `tasks.md` record asserted. |

## 4 · Notable implementation strengths

### 4.1 Component-local generation ref

`listGeneration` is a component ref, not module-scope, satisfying FU-T39-1 and preventing stale reads from overwriting newer ones.

### 4.2 Honest re-read policy

The component re-reads after outcomes that may have changed server state (201, failed) and skips re-read after outcomes that definitely did not (409, 403). This is clearly tested with per-outcome read counts.

### 4.3 Response validation is tolerant for description, strict for name

`readRoles()` rejects elements without a string `name` but coerces any description to either a non-empty string or `null`. This matches the contract's nullable description and avoids brittle failures.

### 4.4 Padded-name handling is explicit

Rather than silently displaying misleading names, padded names are wrapped in a catalogue key that announces the spaces. The key value is pinned by the test.

### 4.5 Session boundary for 401

The 401 case does not assert the component's internal state (which the boundary renders irrelevant); instead it asserts the sign-in screen appears. This is the correct test design.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about sort order, padded names, re-read triggers, and census updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports strong results after four passes

The harness iteratively fixed three disagreements:

- **Row 26 (padded phrase loses its words):** The expected text was built from the key, so changing the key changed the expectation. Fixed by pinning the key's value.
- **Row 13 (non-200 array body shown):** Openapi-fetch puts non-ok bodies in `error`, not `data`. Fixed by testing a 202 with an array body.
- **Row 11 (401 shows could-not-load line):** The session boundary replaces the screen before the component can render. Row 11 was reclassified as equivalent.

Pass 4 added rows 27 and 28 to cover cases killed only by indirect rows.

### 6.2 Equivalent survivor

- **Row 11:** A 401 sets the failed state. Equivalent because the session boundary unmounts the catalogue before that state can render.

### 6.3 Independent run result

- **26 / 27 regressions killed** (including the canary TR-T94-1).
- **1 predicted equivalent survivor**: TR-T94-11 sets the failed state on a 401, but the session boundary replaces the screen before the catalogue can render it, so the mutation has no observable effect.
- **0 broken mutants**.
- **0 expectation disagreements**.

This matches the Phase 7 report exactly.

## 7 · Conclusion

T94's implementation cleanly adds role listing to the catalogue. The validation, sorting, and stale-read prevention are well done, and the test suite is thorough. The whole suite remains green at 3148 / 3148.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3148 / 3148 |
| **Harness (independent run)** | 26 / 27 killed, canary killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
