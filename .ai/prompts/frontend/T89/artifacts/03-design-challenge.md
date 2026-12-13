<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T89 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T89 — `assignRole` (`tasks.md:161`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: an action that mutates the very state T88 decided was immutable

T89 is the first R27 sub-task that is both an action (confirmation step, one-in-flight guard, outcome line) and a mutation that changes the data T88 reads. The design must add a role-name input, confirm it, POST `…/roles/{roleName}`, and then re-read the roles list. The hard part is not the POST: it is reconciling the re-read with T88's invariant that "no action changes roles, so actions must not bump `rolesGeneration`".

The brief reuses the existing action machinery, but the implementation will need a deliberate exception for the roles counter. Below are the issues that should be resolved before the brief is frozen.

---

## 2 · Findings

### 2.1 · `rolesGeneration` must be bumped before the post-204 re-read

**Issue:** T88 keeps `rolesGeneration` separate from `generation` because "no action changes roles" (T88 D2). T89's assignRole **does** change roles, and the brief requires the Roles row to re-read after a 204. If the implementation simply calls `loadRoles(target)` on success without touching `rolesGeneration`, a late `GET /roles` response that was already in flight for the *old* list can land after the re-read starts and overwrite it.

**Severity:** High — silent stale data.

**Evidence:**
- `AccountLookup.tsx` today: `generation.current += 1` inside `confirmAction`, but `rolesGeneration.current` is never touched by actions.
- `loadRoles` stores a result whenever `rolesGeneration.current === issued`.
- Scenario: lookup A finishes, `loadRoles(A)` is in flight with `rolesGeneration = 0`. Admin confirms assignRole; action succeeds; `loadRoles(A)` is called again, still with `rolesGeneration = 0`. The first `GET /roles` returns, sees `0 === 0`, and sets the *old* list. The second `GET /roles` returns later and may be ignored or may overwrite again depending on ordering.

**Recommended brief amendment:**
> After a 204, increment `rolesGeneration.current` and **then** call `loadRoles(target)`. The re-read is intentionally a new roles generation, because the action changed the data.

---

### 2.2 · `auth.yaml` documents only `204` for `assignRole`, but AC4 assumes `404` and `409`

**Issue:** AC4 maps `404 → "no role named X"`, `409 → MFA required`, `403 → may-not-have`, and `other/transport → may-not-have`. The contract at `contracts/api/auth.yaml:440-451` lists only a `204` response. The generated client (`libs/ts/api-client/src/generated/auth.ts:1222-1241`) likewise exposes only `204`. If the server actually returns `404`/`409`, the client will surface them as errors whose typed shape does not include problem details, and the implementation will be guessing at the mapping.

**Severity:** High — contract mismatch; tests may pass against a mock but fail against the real service, or the real service may behave differently.

**Evidence:**
- `auth.yaml` line 449: only `responses: '204': description: Role assigned`.
- Generated `auth.ts` assignRole operation: `responses: { 204: { … content?: never } }`.
- Brief AC4 invents 404/409 semantics without citing a backend decision or contract update.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document the 404 and 409 responses with their problem types, or (b) record these status codes as empirically measured against the running backend (FU-T89-1 style), and update the generated client before implementation. Until then, AC4 is untestable against the contract.

---

### 2.3 · Path-parameter encoding for `roleName` is asserted but not verified in the brief

**Issue:** The brief says "confirm the generated client encodes it (U2) before relying on it." `roleName` is a path parameter, and role names may contain spaces, slashes, percent signs, or Unicode. The generated client passes the value through `params.path.roleName`, but the OpenAPI generator's path encoding is not guaranteed for every character.

**Severity:** Medium — a role name with a slash would break the route; a space may or may not be encoded.

**Evidence:**
- `auth.yaml` `RoleNamePath` is a plain `string` with no `allowReserved` or `style` override.
- Existing path params (`accountUuid`) are UUIDs and do not exercise encoding. `roleName` is user-typed and unconstrained.

**Recommended brief amendment:**
> Add an AC or design note that the implementation must assert the rendered request path contains the encoded role name for at least: a plain name, a name with a space, and a name with a percent-encoded character. If the generated client does not encode, the implementation must pre-encode the value before passing it to the client.

---

### 2.4 · Focus behaviour for the new role-name field is unspecified

**Issue:** T83 D3 says the confirmation step focuses **Cancel** on open, so Enter twice cannot accidentally confirm. T89 adds a text field. If focus goes to Cancel, the admin must tab to the field. If focus goes to the field, it is more natural for typing but violates the T83 guard for the other actions. The brief cites T83 D3-D6 but does not say which control gets focus for assignRole.

**Severity:** Medium — a11y and consistency issue.

**Evidence:**
- `AccountLookup.tsx` line 137-139: `useEffect` focuses `cancelActionRef` whenever `confirmingAction !== null`.
- The brief's AC2 describes a step "naming the role and the account", implying a read-only summary rather than an editable form.

**Recommended brief amendment:**
> Decide and record: (a) the role-name field is on the result screen and the step is read-only (focus stays on Cancel), or (b) the role-name field is inside the step and focus moves to the field. If (b), document how the Enter-twice guard is preserved (e.g., Confirm is disabled until the field is non-empty, or focus is explicitly managed).

---

### 2.5 · "Name as snapshotted at Assign" is ambiguous

**Issue:** AC2 says Confirm sends "the name as **snapshotted** at Assign". "Assign" could mean the moment the Assign button is clicked, or it could mean the Confirm button in the step. If the field is editable inside the step, the value at Confirm is what matters. If the field is read-only in the step, the snapshot must be taken when the step opens.

**Severity:** Medium — affects what the test asserts and what copy appears in the step.

**Evidence:**
- AC2 wording: "Assign opens a step naming the role and the account; Confirm sends … the name as snapshotted at Assign".
- OQ-T89-1 says "The name is trimmed, never re-cased", which is a transform that must happen at some defined moment.

**Recommended brief amendment:**
> Clarify: the value is captured and trimmed when the Assign button is pressed; the step displays that captured value. Confirm always sends the captured value, not a value edited inside the step. Add this to AC2 and to the test manifest.

---

### 2.6 · `assignRole` does not fit the existing `ActionName` type or `KEYS` table

**Issue:** The existing actions are `activate | reinstate | unlock | suspend | delete`, each with a uniform `KEYS` entry and no extra input. `assignRole` needs a role name, a different endpoint shape (`…/roles/{roleName}`), and a 204 response. Adding it to `ActionName` forces every action helper to handle the extra parameter; keeping it separate duplicates the guard/focus/outcome machinery.

**Severity:** Medium — either path complicates the component.

**Evidence:**
- `AccountLookup.tsx` line 28: `ActionName` union.
- Lines 240-292: `confirmAction` dispatches on `ActionName` with shared `settle`, `finish`, and `params`.
- `assignRole` would need an additional `roleName` argument and a 204 branch, and its success handler must call `loadRoles` with a bumped `rolesGeneration`.

**Recommended brief amendment:**
> Record the chosen design: either (a) extend `ActionName` with `'assignRole'` and make `confirmAction` accept an optional `roleName`, or (b) keep `assignRole` as a separate state machine that mirrors the action guard but lives outside the `ActionName` dispatch. Note that option (b) is safer because the UI is different (text field + Assign button).

---

### 2.7 · The existing action pattern reads a 200 body; `assignRole` has no body

**Issue:** Every existing action uses `parseAs: 'stream'` and `response.clone().json()` to read the 200 body. `assignRole` returns 204 with no content. If the implementation copies the stream pattern, it will try to `json()` an empty body and likely throw or behave oddly.

**Severity:** Medium — implementation defect if not called out.

**Evidence:**
- `AccountLookup.tsx` lines 271-291: every action uses `parseAs: 'stream'` and `.clone().json()`.
- `auth.yaml` line 449 and generated `auth.ts` line 1239: `content?: never`.

**Recommended brief amendment:**
> Explicitly state that `assignRole` does **not** use `parseAs: 'stream'` and does **not** read a body. It checks `response.status === 204` and then triggers the roles re-read.

---

### 2.8 · Old roles remain visible while the POST is in flight

**Issue:** The brief says the Roles row re-reads after the 204. Between clicking Confirm and receiving the 204, the old roles list is still displayed. This is probably acceptable, but it should be an explicit decision, because an admin might think the role has not been added yet.

**Severity:** Low — UX, not correctness.

**Evidence:**
- `loadRoles` is not called until the success branch of the POST.
- T88's `roles` state is not cleared by actions (by design, except for the new T89 exception in finding 2.1).

**Recommended brief amendment:**
> Record the decision: the Roles row stays in its previous state during the POST and transitions to Loading only after the 204. This is consistent with not speculatively discarding data before the action is known to have succeeded.

---

### 2.9 · Success and failure copy must use the snapshotted role name, not the live field

**Issue:** AC3 and AC4 require messages that interpolate `roleName`. If the field remains editable after the step opens, or if the admin clears it, the message could accidentally use an empty or changed value unless the implementation stores the snapshot in the action state.

**Severity:** Low — covered by the snapshot clarification, but worth making explicit.

**Evidence:**
- OQ-T89-2 proposes copy: "Account {{accountUuid}} holds the role {{roleName}}."
- AC4 proposes: "The role {{roleName}} needs two-step sign-in …".

**Recommended brief amendment:**
> Add to the implementation constraints: the snapshotted role name is stored alongside `confirmingAction`/`busyAction` state and is the only value passed to the POST and to the outcome message keys.

---

### 2.10 · Census and T56-pin consequences are underspecified

**Issue:** The brief lists "client census: a POST that reads nothing, 204; T56 pin: path `…/roles/{roleName}`". It does not say which file the census row targets, or whether COMPLIANCE should be checked for the absence of this path.

**Severity:** Low — mechanics, but easy to miss.

**Evidence:**
- Existing census rows target the file containing the literal call.
- `ComplianceAccountActions.tsx` has no `/admin/accounts/{accountUuid}` lookup and therefore no `/roles/{roleName}` path; T56 already asserts COMPLIANCE's paths.

**Recommended brief amendment:**
> Specify: add a non-reader census row for `AccountLookup.tsx` POST `/admin/accounts/{accountUuid}/roles/{roleName}`. The T56 pin for `AccountLookup.tsx` gains this path; `ComplianceAccountActions.tsx` remains unchanged.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T89-3 | Offered on every shown state except DELETED | Brief proposes it; acceptable if recorded, but see agents.md "No client-side account-state gating" (this is about action availability, not error copy, so existing `OFFERED` precedent applies). |
| OQ-T89-5 | Unknown account → 500 (FU-T89-1) | Brief says shown as may-not-have if a race reaches it; needs empirical measurement or contract update. |

---

## 4 · Conclusion

T89 is more than "another action with a POST". It breaks T88's "actions don't change roles" invariant, so the design must deliberately bump `rolesGeneration` on a 204 before re-reading. It also introduces a user-typed path parameter and a 204-no-body response, neither of which the existing action machinery handles. Most importantly, the brief assumes `404` and `409` responses that are absent from `auth.yaml` and the generated client.

**Recommended verdict: do not freeze the brief until finding 2.1 and finding 2.2 are resolved.** The other findings can be folded into the brief as clarifications or AC amendments.
