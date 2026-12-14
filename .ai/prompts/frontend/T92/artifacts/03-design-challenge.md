<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T92 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T92 — `removeRoleTemplate` (`tasks.md:164`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: sharing a field between two opposite actions

T92 removes every role in a named template. It reuses T91's template-name field and adds a second button, "Remove template", beside "Assign template". This mirrors T90's lesson for the role field (Assign role / Remove role), but the template actions are new and the stakes are higher: pressing the wrong button grants versus removes a set of roles. The design must make the two actions unmistakably distinct while keeping the field, focus, guard, and copy consistent.

---

## 2 · Findings

### 2.1 · `auth.yaml` documents only `204` for `removeRoleTemplate`, but AC4 assumes `404`, `403`, and `500/transport`

**Issue:** AC4 maps 404 → "no such template", 403 → access denied, and 500/transport → "may-still-hold". The contract at `contracts/api/auth.yaml:480-494` lists only a `204` response for `DELETE /admin/accounts/{accountUuid}/role-templates/{templateName}`. The generated client likewise exposes only `204`.

**Severity:** High — same contract mismatch as T89/T90/T91; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 492-494: only `responses: '204': description: Role template removed`.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 404, 403, and a generic error response, or (b) record these as empirically measured (FU-T89-1 style) before implementation. Until then, AC4 is untestable against the contract.

---

### 2.2 · Enter in the template field maps to Assign template, not Remove template

**Issue:** AC2 says "Enter in the template field stays Assign template". With two buttons now attached to the same field, this is a deliberate but unexplained choice. It means a keyboard user who tabs to the template field and presses Enter will *grant* roles, not remove them. The brief does not justify why Assign is the default action rather than the first button in DOM order or the action currently focused.

**Severity:** Medium — UX/a11y risk; could surprise admins who expect Enter to activate the focused or first-listed action.

**Evidence:**
- AC2: "Enter in the template field stays Assign template".
- T90's role field maps Enter to Assign role, but there the two buttons are also ordered Assign then Remove.

**Recommended brief amendment:**
> Record the rationale: "Assign template is the safer/default action, so Enter in the template field always opens the Assign template step." If Remove template should also be reachable by keyboard, state that it is reached by Tab to the Remove template button and then Enter/Space, not by Enter in the field.

---

### 2.3 · The step copy is long and contains a subtle atomicity claim

**Issue:** OQ-T92-1 proposes the step message: "Account {{accountUuid}} will no longer hold template {{templateName}}. A role it also holds directly or through another template stays." This is two sentences and must fit in the status region. It also asserts a specific persistence rule for roles held through other means, which may not be obvious to the admin.

**Severity:** Low-Medium — copy/announcement risk.

**Evidence:**
- OQ-T92-1 as cited in Phase 1.

**Recommended brief amendment:**
> Pin the exact catalogue key and text, and add an AC asserting the full step message is rendered in the live region. Verify the second sentence is accurate and not misleading if the backend semantics change.

---

### 2.4 · The 409 mapping is defensive and untested

**Issue:** OQ-T92-3 says "409 mapped to the failed line, as T90 (never produced)". T90's `removeRole` maps 409 to the failed line because no 409 was ever measured. Adding the same defensive mapping for `removeRoleTemplate` is consistent but should be flagged as untested; if the backend later starts returning 409, the frontend will show a generic failed line rather than a specific one.

**Severity:** Low — defensive, but masks future backend behaviour.

**Evidence:**
- OQ-T92-3 in Phase 1.
- T90 D4 comment: "No 409 was ever measured; it reads as the failed line."

**Recommended brief amendment:**
> State explicitly that 409 is mapped to the failed line as a defensive fallback and is not expected to be produced. If the contract ever documents a 409, the copy should be revised.

---

### 2.5 · The template field must render if either template action is offered, but their gates may differ

**Issue:** The brief says "The field renders if either template action is offered; each button asks its own gate." T91's `assignRoleTemplate` gate is `shown.status !== 'DELETED'`. T92's gate is not yet defined. If they differ, the field may appear with only one button, which is fine, but the test must cover all combinations: only Assign offered, only Remove offered, both offered, neither offered.

**Severity:** Low-Medium — test coverage gap if gates diverge.

**Evidence:**
- T90 Phase 7 fixed a production defect where Remove button was inside Assign's gate. The same lesson applies here.
- Brief constraint: "each button asks its own gate".

**Recommended brief amendment:**
> Define T92's `OFFERED.removeRoleTemplate` predicate explicitly. Recommend `shown.status !== 'DELETED'` for parity with T91, unless measurement shows otherwise. Add test cases for the four visibility combinations.

---

### 2.6 · Mutual in-flight guard now covers four role actions

**Issue:** With `removeRoleTemplate` added to `RoleAction` and `isRoleAction()`, the one-in-flight guard must block all four role actions mutually. The brief mentions this but does not specify which tests verify it beyond T91's existing guard tests.

**Severity:** Low — implementation is straightforward, but missing tests are a risk.

**Evidence:**
- Brief constraint: "'removeRoleTemplate' joins `ActionName`, `RoleAction`, `isRoleAction()`".
- AC6: "One in flight with every action".

**Recommended brief amendment:**
> Add explicit AC6 sub-cases: "While Assign role is out, Remove template opens nothing", "While Remove template is out, Assign role opens nothing", and similarly for the other two role actions. This ensures the `isRoleAction()` helper is exercised for all four actions.

---

### 2.7 · Census and pin consequences

**Issue:** The brief lists: client census (a DELETE non-reader), T56 (a third DELETE, no new path), T28 count 6, key set. These need exact targets.

**Severity:** Low — mechanics, but easy to miss.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks non-reader client calls.
- `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56) pins method/path combinations.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:1240` pins the catalogue key set.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add DELETE `/admin/accounts/{accountUuid}/role-templates/{templateName}` non-reader row for `AccountLookup.tsx`.
> - T56 pin: add a third DELETE row for the role-templates path (same path as T91 POST, different method).
> - `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`: add new admin catalogue keys to the key-set pin.
> - T28 count: update the expected gate/action count if T92 changes it.

---

### 2.8 · Snapshot and refusal state are shared across two template actions

**Issue:** Both Assign template and Remove template snapshot from the same `templateName` field and use the same `templateNameRefused` flag. This is correct, but it means opening one step after the other reuses the current field value. If the admin opens Assign template, cancels, changes the field, then opens Remove template, the snapshot will be the new value. This is probably intended but should be explicit.

**Severity:** Low — behavioural assumption.

**Evidence:**
- Brief constraint: "`openRoleStep` reads the template field for both template actions".

**Recommended brief amendment:**
> Add an AC or test case asserting that Remove template snapshots the current template field value, not a stale value from a previously opened step.

---

### 2.9 · Cancel focus return must distinguish the two template buttons

**Issue:** AC2 says "Cancel returns focus to Remove template". With two template buttons, `actionButtons.current` must correctly hold the Remove template button ref. The implementation must ensure the ref is set and restored.

**Severity:** Low — implementation detail.

**Evidence:**
- AC2 requirement.

**Recommended brief amendment:**
> No change needed; ensure the test asserts focus returns specifically to the Remove template button after Cancel.

---

### 2.10 · No self-ADMIN guard is inherited, not new

**Issue:** OQ-T92-2 says "No self-ADMIN guard (R20, T90 D5); FU-T90-1 widened to templates". This is consistent with T90 but should be verified: the UI allows an ADMIN to remove a template from their own account, and the server is the backstop.

**Severity:** Low — policy consistency.

**Evidence:**
- OQ-T92-2 in Phase 1.
- T90 D5: no self-ADMIN guard for role removal.

**Recommended brief amendment:**
> Record that T92 follows T90: no self-ADMIN guard; the server refuses if necessary. Add a test only if measurement shows a specific server response.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T92-1 | Exact copy for step, success, failed, notFound | Needs pinning; the step message is long and contains an atomicity/persistence claim. |
| OQ-T92-2 | Self-ADMIN guard | Inherited from T90; no blocker unless measurement changes. |
| OQ-T92-3 | 409 mapping | Defensive mapping; untested. |

---

## 4 · Conclusion

T92 is a natural extension of T91: it reuses the template-name field and adds the symmetric removal action. The design is sound if it follows T90's lesson of separate gates for shared-field actions. The biggest risks are the contract mismatch on 404/403 (finding 2.1), the unexplained Enter mapping (finding 2.2), and the need for explicit visibility-combination tests (finding 2.5).

**Recommended verdict:** the brief can be frozen once finding 2.1 is resolved and findings 2.2, 2.5, and 2.7 are folded in as explicit constraints. OQ-T92-1 copy should be pinned before implementation.
