<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T95 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T95 — `createRoleTemplate` (`tasks.md:167`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a template-creation form that depends on another list, with checkboxes

T95 adds a second catalogue section for role templates. It reuses T93's create pattern but adds a multi-select of existing roles via checkboxes, sourced from T94's loaded list. The big design challenge is managing the dependency between the role list and the template form: the form is unusable until roles load, a role may disappear between load and submit (404), and the child component needs a way to ask the parent to refresh the list without introducing shared mutable state.

---

## 2 · Findings

### 2.1 · `auth.yaml` documents only `201` for `createRoleTemplate`, but AC4 assumes `409`, `404`, `403`, `400`, and `500/transport`

**Issue:** AC4 maps 409 → already exists, 404 → a chosen role no longer exists (re-read list), 403 → forbidden, 400/500/transport → failed. The contract at `contracts/api/auth.yaml:530-548` lists only a `201` response for `POST /admin/role-templates`. The generated client likewise exposes only `201`.

**Severity:** High — same contract mismatch as T93/T94; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 542-548: only `responses: '201': description: The created role template`.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 409, 404, 403, 400, and a generic error response with their problem types, or (b) record these as empirically measured before implementation. Until then, AC4 is untestable against the contract.

---

### 2.2 · The checkbox design creates a hard dependency on the role list's state

**Issue:** OQ-T95-1 proposes checkboxes sourced from T94's loaded role list. This means `TemplateCatalogue` cannot function until roles are loaded, and must handle loading, failed, and empty-list states. AC6 mentions loading/failed but is silent on the empty-list case.

**Severity:** Medium — behavioural gap.

**Evidence:**
- AC6: "No checkboxes while the role list is loading or failed: a line says roles must load first, and Create template is refused".
- AC1 mentions "one checkbox per role in the loaded list" but not zero roles.

**Recommended brief amendment:**
> Extend AC6 to cover the empty-list case: when the role list loads as empty, show the same "roles must load first" line (or a distinct "No roles exist" line) and refuse to create a template. Add a test case for `GET /admin/roles` returning `[]`.

---

### 2.3 · The 404 refresh callback must not introduce shared mutable state

**Issue:** AC4 says a 404 "A role you chose no longer exists" triggers a role-list re-read. The brief says `RoleCatalogue.tsx` should render `TemplateCatalogue` and pass a callback. This callback is the right pattern, but it must be a function prop, not a module-scope ref or shared state. The brief should make this explicit.

**Severity:** Medium — architecture risk.

**Evidence:**
- Brief "Files to Modify": "`RoleCatalogue.tsx` (render it with the loaded roles, and a callback to re-read the list on a 404)".
- Constraint: "no module-scope state".

**Recommended brief amendment:**
> State explicitly that `RoleCatalogue` passes `roles: Role[]` and `onRefreshRoles: () => void` as props to `TemplateCatalogue`. The callback calls `loadList()` in `RoleCatalogue` and does not share module-scope refs or state.

---

### 2.4 · The sort order of roles in the step is not fully specified

**Issue:** OQ-T95-3 says roles are shown in the step "in the order the server will store them (sorted, measured)". It is unclear whether this means code-unit order (like T94), alphabetical, or insertion order. If the step lists checked roles in a different order than the checkboxes, the admin may be confused.

**Severity:** Low — precision gap.

**Evidence:**
- OQ-T95-3: "Roles shown in the step in the order the server will store them (sorted, measured)".

**Recommended brief amendment:**
> Define the step's role order as code-unit sorted (matching T94's list order) and pin it in a test case with roles checked out of order.

---

### 2.5 · Template-name validation should be explicit about using `isSendableRoleName`

**Issue:** AC5 says "the name as T93 (sendable after trim)". T93 uses `isSendableRoleName`, which was designed for role names that later travel in URL paths. Template names also travel in URL paths (T91/T92), so this reuse is correct, but the brief should state the rationale.

**Severity:** Low — clarity.

**Evidence:**
- AC5: "Refused locally: the name as T93 (sendable after trim)".
- T91/T92 use template names as path parameters.

**Recommended brief amendment:**
> State that `TemplateCatalogue` imports `isSendableRoleName` from `./roleName` because template names are later used as URL path parameters (T91/T92), so the same sendability rule applies.

---

### 2.6 · The "no role checked" refusal needs its own line

**Issue:** AC5 says refused locally if "no role checked". This needs a distinct catalogue line, not reuse of the role-list loading line or a generic refusal. The field to mark is also unclear — checkboxes are not a single input, so `aria-invalid` may not apply cleanly.

**Severity:** Low-Medium — copy/a11y gap.

**Evidence:**
- AC5: "Refused locally: ... no role checked".

**Recommended brief amendment:**
> Add a catalogue key `admin.createTemplateNoRolesRefused` (or similar) and a test asserting it appears when no checkbox is checked. Decide whether to set `aria-invalid` on a group fieldset or to rely on the refusal line alone.

---

### 2.7 · Census consequences are extensive

**Issue:** The brief lists: client census POST non-reader, T56 fourth admin module, credential `<Form>` table, design-system render sites and union, key set, older suites' text-input counts now with checkboxes. These need exact targets.

**Severity:** Low — mechanics.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks non-readers.
- `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` has a `<Form>` render-site allowlist and may count text inputs.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` pins catalogue keys and design-system primitives.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add POST `/admin/role-templates` non-reader row for `TemplateCatalogue.tsx`.
> - T56 pin: add POST `/admin/role-templates` row (or update if it already covers admin modules).
> - `<Form>` allowlist: add the template-create form if it uses `<Form>`.
> - Design-system render sites: add `TemplateCatalogue.tsx` if the render-site census covers it.
> - Key-set pin: add new keys for template section, fields, step, outcomes, refusal, and "roles must load first".
> - Older suites: update any test that counts text inputs to account for checkboxes (if it is a global count).

---

### 2.8 · The step message for templates cannot be undone

**Issue:** Like T93's roles, templates cannot be removed (no endpoint). The confirmation step should say so. The brief mentions this in the Purpose but not in the ACs.

**Severity:** Low — copy gap.

**Evidence:**
- Purpose: "after a confirmation that says templates cannot be removed".
- AC2: "a step naming the template, its roles, and that it cannot be undone".

**Recommended brief amendment:**
> No change needed; AC2 already covers it. Ensure the catalogue key value is pinned by the test, as in T93.

---

### 2.9 · COMPLIANCE must not see or trigger template creation

**Issue:** Because `TemplateCatalogue` is rendered inside `RoleCatalogue`, which is inside `AdminScreen` for ADMIN only, COMPLIANCE should not reach it. But the brief should make this a testable AC.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC1: "COMPLIANCE none".

**Recommended brief amendment:**
> Add an explicit assertion that COMPLIANCE renders the admin screen with no template-catalogue section and no `POST /admin/role-templates` request.

---

### 2.10 · The request body shape for roleNames needs pinning

**Issue:** AC2 says the body is `{name, roleNames}` (+ description if not blank). The order of `roleNames` in the JSON array may matter for 409/idempotence or for the backend's storage. The brief should state whether `roleNames` is sorted before sending.

**Severity:** Low — precision gap.

**Evidence:**
- AC2: "Confirm sends `POST /admin/role-templates` `{name, roleNames}` (+ description if not blank)".
- OQ-T95-3: roles shown sorted in the step.

**Recommended brief amendment:**
> State whether `roleNames` is sent in code-unit sorted order, in checkbox/display order, or in check order. Add a test asserting the exact JSON body.

---

### 2.11 · Focus management after clearing checkboxes on 201

**Issue:** AC3 says fields and checks are cleared on 201. After clearing, focus should go to the outcome line (consistent with T93). If checkboxes had focus, clearing them does not move focus, which could leave it on a now-unchecked box. The brief should state the intended focus target.

**Severity:** Low — a11y detail.

**Evidence:**
- AC3: "fields and checks cleared".
- T93 moves focus to the outcome line on success.

**Recommended brief amendment:**
> State that on 201, focus moves to the outcome line in the catalogue region, as T93 does. On failure, focus stays on the Create template button or moves to the outcome line.

---

### 2.12 · A role deleted between list load and submit must not crash the component

**Issue:** If the admin checks a role and it is deleted before Confirm, the backend returns 404. The frontend must re-read the list and show the 404 line. The implementation must ensure the checkbox state remains valid (the deleted role's checkbox will disappear on re-read).

**Severity:** Low — edge case.

**Evidence:**
- AC4: "404 'A role you chose no longer exists.' and the role list re-read".

**Recommended brief amendment:**
> Add a test case: check a role, mock `POST /admin/role-templates` to return 404, assert the 404 line appears, assert `GET /admin/roles` is re-fetched, and assert the checkbox set updates.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T95-1 | Checkbox design and empty-list handling | Needs explicit empty-list UX. |
| OQ-T95-2 | Child component prop contract | Needs explicit props (`roles`, `onRefreshRoles`, possibly `loading`/`failed`). |
| OQ-T95-3 | Sort order of roles in step and request body | Needs pinning. |
| OQ-T95-4 | Odd role names in JSON body | Acceptable; 404 covers deletion. |

---

## 4 · Conclusion

T95 is the most complex of the catalogue tasks because it combines T93's create form with T94's list and adds a multi-select. The checkbox design is the right call for accuracy, but it creates a tight dependency that must be handled carefully. The biggest risks are the contract mismatch (finding 2.1), the role-list dependency including empty-list state (finding 2.2), and the parent-child callback architecture (finding 2.3).

**Recommended verdict:** the brief can be frozen once finding 2.1 is resolved and findings 2.2–2.7, 2.10, and 2.12 are folded in as explicit constraints.
