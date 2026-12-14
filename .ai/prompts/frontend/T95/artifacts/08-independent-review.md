<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T95 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T95 — `createRoleTemplate` (`tasks.md:167`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx` | **41 / 41 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3189 / 3189 passed**, 79 files |
| `python3 -I .ai/prompts/frontend/T95/artifacts/07-mutation-harness.py` | **40 / 42 killed**, canary killed, **2 predicted equivalent survivors**, 0 broken, 0 disagreements |

The whole-suite count is **3189 / 3189**, up by 41 tests from the T94 baseline of 3148, which matches the new T95 suite exactly.

## 2 · What the implementation does

### 2.1 New file: `TemplateCatalogue.tsx`

- A child component rendered by `RoleCatalogue.tsx` with props `roleNames: string[] | null` and `onRolesStale: () => void`.
- Has its own local state for template name, description, checked roles, refusal flags, pending snapshot, busy, and outcome.
- Has its own `inFlight` ref, independent of the lookup and role-catalogue guards.
- `openStep()` trims name and description, validates name with `isSendableRoleName`, validates description ≤ 255 UTF-16 units, requires at least one checked role, and snapshots the checked roles (filtered against the current list, sorted in code-unit order).
- `confirm()` sends a literal streamed `POST '/admin/role-templates'` with body `{ name, roleNames }` or `{ name, description, roleNames }`.
- Maps 201 → success (clears fields and checks), 401 → null (session boundary), 409 → conflict, 404 → notFound (calls `onRolesStale()` to re-read roles), 403 → forbidden, other → failed.
- On non-success, fields and checks are kept for retry.
- Renders checkboxes only when `roleNames` is non-null and non-empty; shows waiting line while null, "no roles" line when empty.
- Padded role names are rendered via `admin.roleNamePadded`, reusing T94's key.
- Step shows checked roles in an `EntryList` with the same padded-name handling.

### 2.2 `RoleCatalogue.tsx`

- Passes `roleNames={list.kind === 'loaded' ? list.roles.map((role) => role.name) : null}` to `TemplateCatalogue`.
- Passes `onRolesStale={loadList}` so a 404 in template creation triggers a role-list re-read.
- The callback is a prop, not module-scope state.

### 2.3 Catalogue additions

- New keys for template section: `admin.createTemplateIntro`, `admin.createTemplateNameLabel`, `admin.createTemplateDescriptionLabel`, `admin.createTemplateRolesIntro`, `admin.createTemplateRolesWaiting`, `admin.createTemplateRolesNone`, `admin.createTemplateAction`, `admin.createTemplateConfirmMessage`, `admin.createTemplateRolesListLabel`, `admin.createTemplateCancelAction`, `admin.createTemplateConfirmAction`, `admin.createTemplateSubmitting`, `admin.createTemplateSucceededMessage`, `admin.createTemplateConflictMessage`, `admin.createTemplateNotFoundMessage`, `admin.createTemplateForbiddenMessage`, `admin.createTemplateFailedMessage`, `admin.createTemplateNameRefused`, `admin.createTemplateDescriptionRefused`, `admin.createTemplateRolesRefused`.

### 2.4 Census and pin updates

- Client census updated with POST `/admin/role-templates` non-reader row for `TemplateCatalogue.tsx`.
- T56 pin updated with POST `/admin/role-templates`.
- `<Form>` allowlist updated for the new form in `TemplateCatalogue.tsx`.
- Design-system render sites and union updated.
- Key-set pin updated with the new catalogue keys.
- Older suites' text-input counts updated where checkboxes affected them.

## 3 · Test manifest

The named suite contains **41 vitest tests** across **7 ACs** (the suite adds AC7 for ownership/census):

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | ADMIN sees section, fields, unchecked boxes in list order; COMPLIANCE sees nothing; padded and markup names handled as text. |
| AC2 | 5 | Step names template, lists checked roles sorted, warns cannot be undone; focus on Cancel; Confirm sends correct body with trimmed name and sorted roleNames; description trimmed; snapshot isolated from later edits; Cancel returns focus and keeps fields. |
| AC3 | 1 | 201 shows created line in template region, focused, fields and checks cleared, no role re-read. |
| AC4 | 7 | 409/403/400/500/202/transport each show their line, keep fields, no role re-read; 404 shows not-found line and re-reads roles; 401 handled by session boundary; in-flight guard; independence from role-catalogue actions. |
| AC5 | 7 | Name refusals as T93; description over 255; no role checked; checked-then-unchecked counts as none; refusal clears prior outcome; all three refused at once. |
| AC6 | 4 | Waiting line while roles load; failed role list shows waiting line; empty roles shows "no roles" line; newly created role joins boxes unchecked while existing checks persist. |
| AC7 | 2 | No key leaks across loaded/loading/failed/empty/step/outcome states; `tasks.md` record asserted. |

## 4 · Notable implementation strengths

### 4.1 Clean parent-child contract

`TemplateCatalogue` receives only `roleNames` and `onRolesStale`. No module-scope state, no shared refs. The 404 re-read is triggered by a simple callback.

### 4.2 Snapshot filters against current list and sorts

`openStep()` computes `chosen` by filtering checked roles against the current `roleNames`, then sorts them. This means a role checked but no longer listed will not be sent, and the step shows roles in deterministic order.

### 4.3 Three live regions on ADMIN's screen

The test asserts exactly three `[role="status"]` regions (lookup, role catalogue, template catalogue) and reads the third for template outcomes, ensuring outcomes land in the right place.

### 4.4 404 handling is precise

On 404, the role list is re-read, the not-found line is shown, and a subsequent create attempt sends only roles still listed. The test pins the second body to `['USER']` after COMPLIANCE is dropped from the list.

### 4.5 Independent guards

A role creation in flight does not block template creation, and template outcomes stay in the template region only. The test verifies both directions.

### 4.6 Empty and loading states are distinct

Three separate UX states: waiting while `roleNames === null`, "no roles" when empty, and checkbox list when loaded. Each has its own line and refuses create appropriately.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about contract mismatch, dependency on role list, callback architecture, sort order, and census updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 40 / 40 killable regressions killed

The harness covers:

- **Availability (TR-T95-1 to -3, -38):** list never read, COMPLIANCE gets catalogue, section not rendered, ADMIN arrival with none checked.
- **Step/snapshot (TR-T95-4 to -8, -37):** sort dropped, step names no template, body not sorted, description not trimmed, snapshot reads live fields, outcome names field not snapshot, Cancel focus.
- **Outcomes (TR-T95-9 to -14, -16 to -19, -34 to -37):** 201 not success, success keeps fields, every outcome clears fields, conflict line wrong, not-found line wrong, no re-read, re-read after every outcome, no re-read after failed, failed line is created line.
- **Refusals (TR-T95-20 to -27, -35, -39 to -41):** name check skipped, description limit off, no role checked not refused, checked-unchecked counts, outcome stays when refused, all refused at once, empty name, 64 characters.
- **List dependency (TR-T95-28 to -33, -42, -43):** boxes shown while loading, no waiting line, empty list shows boxes, no empty line, role re-read clears checks, new role not added unchecked, key leak.
- **Pass 4 rows (TR-T95-38 to -43):** COMPLIANCE's, empty name, 64 characters, checks surviving re-read, ADMIN arrival, key leak.

### 6.2 Equivalent survivors

- **TR-T95-4:** The sort in `openStep` is dropped. Equivalent because `roleNames` is already in code-unit order from the parent.
- **TR-T95-19:** A 401 is scored as failed. Equivalent because the session boundary replaces the screen before the component can render.

### 6.3 Independent run result

- **40 / 42 regressions killed** (including the canary TR-T95-1).
- **2 predicted equivalent survivors**:
  - **TR-T95-4:** The sort in `openStep` is dropped. Equivalent because `roleNames` is already in code-unit order from `RoleCatalogue`.
  - **TR-T95-19:** A 401 is scored as failed. Equivalent because the session boundary replaces the screen before the component can render.
- **0 broken mutants**.
- **0 expectation disagreements**.

This matches the Phase 7 report exactly.

## 7 · Conclusion

T95's implementation is the most complex catalogue addition so far, but it is well-architected: a clean prop-based child component, independent guard, precise 404 re-read handling, and comprehensive test coverage. The whole suite remains green at 3189 / 3189.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 41 / 41 |
| **Whole suite** | 3189 / 3189 |
| **Harness (independent run)** | 40 / 42 killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
