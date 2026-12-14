<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T96 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T96 — `listRoleTemplates` (`tasks.md:168`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: displaying templates and their role lists consistently with the role catalogue

T96 is the symmetric read companion to T95, just as T94 was to T93. It adds a list of role templates to `TemplateCatalogue.tsx`, below the create form. The list must handle the same validation, sorting, padded-name, and stale-read concerns as T94, plus the extra complexity that each template contains its own list of roles. The main challenge is keeping the list's rendering and re-read behaviour consistent with T94 while not overcomplicating the shared `TemplateCatalogue` component.

---

## 2 · Findings

### 2.1 · `auth.yaml` documents only `200`/`201` for `/admin/role-templates`, but AC3/AC4 assume `403`, `500`, `transport`, and other statuses

**Issue:** AC3 maps 403/500/transport/2xx-not-200/invalid body → could-not-load line. AC4 maps 400/500/transport → re-read triggers. The contract at `contracts/api/auth.yaml:530-562` lists only `201` for POST and `200` for GET. The generated client likewise exposes only those statuses.

**Severity:** High — same contract mismatch as T93–T95; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 542-548 and 555-562: only `201` and `200` responses.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 403, 400, 500, and a generic error response for both GET and POST, or (b) record these as empirically measured before implementation. Until then, AC3 and AC4 are untestable against the contract.

---

### 2.2 · The list shares `TemplateCatalogue`'s status region, which may conflate create outcomes with list states

**Issue:** The brief says the list is rendered in `TemplateCatalogue.tsx` after the form and step. `TemplateCatalogue` already has a `StatusRegion` for create-form refusals, busy state, and outcomes. Adding list loading/failed state to the same region could cause confusion: a failed list read might overwrite a create outcome, or vice versa. Alternatively, the list could have its own status region, making four regions on ADMIN's screen.

**Severity:** Medium — UX/clarity risk.

**Evidence:**
- OQ-T96-2: "The list's place: in `TemplateCatalogue`, after its form and step".
- T94's role list uses plain `Text` elements outside any `StatusRegion` for loading/failed/empty states.

**Recommended brief amendment:**
> State whether template-list loading/failed/empty lines are rendered as plain `Text` (like T94) outside the create-form `StatusRegion`, or inside it. If inside, specify precedence when both a create outcome and a list state exist. Pin the expected region count in tests (3 or 4).

---

### 2.3 · Validation of `roleNames` needs to allow empty arrays

**Issue:** OQ-T96-1 says an element must have a string `name` and an array of strings `roleNames`. OQ-T96-3 says an empty `roleNames` is shown as "None" rather than failing the whole read. The validation function must therefore accept `[]` as a valid `roleNames` value, while still rejecting non-array values like `null`, `5`, or `{...}`.

**Severity:** Low — edge-case precision.

**Evidence:**
- OQ-T96-1 and OQ-T96-3 as stated.

**Recommended brief amendment:**
> Define `readTemplates()` to accept `roleNames: []` as valid and render its roles as "None". Reject the whole list only if `roleNames` is missing or not an array, or if any element is not a string.

---

### 2.4 · Sort order for templates and their roles must be pinned

**Issue:** AC2 says templates are sorted by name in code-unit order, and each template's roles are sorted by name in code-unit order and joined with ", ". The brief should make the sort order explicit and test it with mixed-case input, as T94 does.

**Severity:** Low — precision.

**Evidence:**
- AC2 as stated.
- T94's sort test uses mixed-case input to pin code-unit order.

**Recommended brief amendment:**
> Add a test case with templates and roles in unsorted, mixed-case order, asserting the final rendered order is code-unit sorted.

---

### 2.5 · Re-read triggers are subtle and must be explicit

**Issue:** AC4 says re-read after create answered 201 or a failure that cannot say (400, 500, transport), but not after 409, 404, or 403. This mirrors T94 but must be tested precisely. The brief should state which create outcomes trigger a template-list re-read.

**Severity:** Low — behavioural precision.

**Evidence:**
- AC4 as stated.
- T94's AC4 has the same pattern for role-list re-reads.

**Recommended brief amendment:**
> State explicitly in AC4: `loadTemplates()` is called after create-template 201, 400, 500, or transport failure. It is not called after 409, 404, or 403. Pin read counts for each outcome.

---

### 2.6 · The list stays during a re-read must be tested against stale responses

**Issue:** AC4 says the list stays during a re-read and an older read never lands over a newer one. This requires a generation ref, as in T94. The test should hold an older response and release it after a newer one lands.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC4 as stated.
- T94 has a stale-read test.

**Recommended brief amendment:**
> Add a test case: hold the first template-list read, trigger a create that causes a re-read, release the older read, and assert the newer data remains.

---

### 2.7 · Census and pin consequences

**Issue:** The brief lists: client census (GET reader), T56 (`TemplateCatalogue`'s methods become GET, POST), key set, older suites' routing. These need exact targets.

**Severity:** Low — mechanics.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks readers.
- `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56) pins method/path combinations.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:1240` pins catalogue keys.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add `GET /admin/role-templates` reader row for `TemplateCatalogue.tsx`.
> - T56 pin: update `TemplateCatalogue`'s methods to include `GET /admin/role-templates` and `POST /admin/role-templates`.
> - Key-set pin: add keys for template list loading, failed, empty, label, name label, description label, roles label.
> - Older suites: route `GET /admin/role-templates` apart in T89–T94 suites and T95's suite, returning `[]`.

---

### 2.8 · Older suites' routing must be updated to avoid unexpected-request failures

**Issue:** OQ-T96-4 says older suites that already route `GET /admin/roles` apart must also route `GET /admin/role-templates` apart, returning `[]`. If not, `TemplateCatalogue`'s mount-time GET will hit an unhandled request and fail tests in unrelated suites.

**Severity:** Medium — cross-suite breakage risk.

**Evidence:**
- OQ-T96-4 as stated.
- T95's suite already serves `GET /admin/role-templates` for create tests.

**Recommended brief amendment:**
> List the suites that need the new route: all admin role-matrix suites that mount the admin screen and currently route `GET /admin/roles` (T89, T90, T91, T92, T93, T94). T95 already serves it. Add `GET /admin/role-templates` → `[]` to each.

---

### 2.9 · Empty template list state must be distinct from loading and failed

**Issue:** AC3 says "No templates." for `[]`. The brief should specify where this line appears and that it replaces the loading line. It should also ensure the create form remains usable when no templates exist.

**Severity:** Low — UX clarity.

**Evidence:**
- AC3 as stated.
- T94 has a similar empty-list line.

**Recommended brief amendment:**
> State that an empty template list shows the "No templates." line (distinct from loading and failed lines) and that the create form remains available.

---

### 2.10 · COMPLIANCE must not trigger the GET

**Issue:** AC1 says COMPLIANCE: no read, no list. Since `TemplateCatalogue` is inside `RoleCatalogue` which is ADMIN-only, this should hold, but should be a testable AC.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC1 as stated.

**Recommended brief amendment:**
> Add an explicit assertion that COMPLIANCE renders the admin screen with no template-list section and no `GET /admin/role-templates` request.

---

### 2.11 · Padded template and role names should reuse T94's marker

**Issue:** AC2 says padded names are marked, reusing T94 D4. The implementation should use the same `admin.roleNamePadded` key for template names and role names within templates.

**Severity:** Low — consistency.

**Evidence:**
- AC2: "Name (padded names marked, T94 D4)".

**Recommended brief amendment:**
> State that both template names and role names inside templates use `admin.roleNamePadded` when padded. Add a test case.

---

### 2.12 · The roles string join should not use server text

**Issue:** AC2 says roles are "joined with ', '"". This must be done with a catalogue key or literal separator, not by concatenating role names with server-provided content. The final string should be pure text with no markup.

**Severity:** Low — safety.

**Evidence:**
- AC2 as stated.
- AC5: "Names, descriptions and roles render as text".

**Recommended brief amendment:**
> Use a catalogue key or template literal for the join separator (e.g., `roles.join(', ')` with a pinned separator). Test that the rendered roles string contains only the role names and the separator.

---

### 2.13 · No refresh button is implied but not stated

**Issue:** Like T94, there is no refresh button. The list is read on arrival and after create outcomes. If the list fails to load, the admin must navigate away and back.

**Severity:** Low — UX gap.

**Evidence:**
- OQ-T96-2 places the list in `TemplateCatalogue`; no refresh button is mentioned.

**Recommended brief amendment:**
> State explicitly that T96 provides no refresh button; recovery from a failed load is by leaving and re-entering the admin screen.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T96-1 | Validation details | Needs explicit allowance for empty `roleNames`. |
| OQ-T96-2 | List placement and status region | Needs decision on shared vs separate status region. |
| OQ-T96-3 | Empty `roleNames` display | Needs test case. |
| OQ-T96-4 | Older suites' routing | Needs exact list of suites to update. |

---

## 4 · Conclusion

T96 is a natural extension of T94's list pattern into `TemplateCatalogue`. The implementation should closely mirror `RoleCatalogue`'s list handling. The biggest risks are the contract mismatch (finding 2.1), the status-region placement decision (finding 2.2), and the cross-suite routing updates needed to keep older tests green (finding 2.8).

**Recommended verdict:** the brief can be frozen once finding 2.1 is resolved and findings 2.2, 2.3, 2.5, 2.7, 2.8, and 2.9 are folded in as explicit constraints.
