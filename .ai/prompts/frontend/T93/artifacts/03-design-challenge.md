<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T93 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T93 — `createRole` (`tasks.md:165`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a global role-creation surface that must stay coherent with per-account role assignment

T93 is the first admin operation that is not about the shown account. It introduces a new `RoleCatalogue.tsx` component rendered below the lookup for ADMIN only, with its own form, step, outcomes, and in-flight guard. The big design challenge is to keep this new surface consistent with the existing admin patterns (T83–T92) while handling the fact that it mutates global state, has an optional description field, and must warn the admin that roles cannot be deleted.

---

## 2 · Findings

### 2.1 · `auth.yaml` documents only `201` for `createRole`, but AC4 assumes `409`, `403`, `400`, and `500/transport`

**Issue:** AC4 maps 409 → "already exists", 403 → access denied, 400/500/transport → "may not have been created". The contract at `contracts/api/auth.yaml:496-514` lists only a `201` response for `POST /admin/roles`. The generated client likewise exposes only `201`.

**Severity:** High — same contract mismatch as T89–T92; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 508-514: only `responses: '201': description: The created role`.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 409, 403, 400, and a generic error response with their problem types, or (b) record these as empirically measured (FU-T93-1 style) before implementation. Until then, AC4 is untestable against the contract.

---

### 2.2 · OQ-T93-1 proposes refusing names the server would accept, which is correct but needs to be explicit

**Issue:** The brief says reuse `isSendableRoleName` so every role the SPA creates is one the SPA can assign. This is a good policy, but it means the frontend refuses names the backend would accept. This must be recorded as a deliberate frontend constraint, with FU-T93-1 tracking the backend's looser rule.

**Severity:** Low-Medium — policy clarity.

**Evidence:**
- OQ-T93-1: "Refuse the server-accepted names nothing can use".
- `AccountLookup.tsx` line 44: `isSendableRoleName` is currently module-private.

**Recommended brief amendment:**
> State explicitly that `isSendableRoleName` is exported from `AccountLookup.tsx` and reused in `RoleCatalogue.tsx`, and that the SPA's refusal set is a strict subset of what the server accepts. Record FU-T93-1 as a backend follow-up to align the server's accepted name set with the SPA's.

---

### 2.3 · Description validation (255 chars) is mentioned but not detailed

**Issue:** AC5 says "a description over 255" is refused locally. The brief does not say what happens at exactly 255, whether the limit is measured or assumed, whether multibyte characters count as one, or whether the description field has any other refused content (e.g., leading/trailing whitespace-only descriptions).

**Severity:** Low-Medium — edge-case ambiguity.

**Evidence:**
- AC5: "a description over 255".
- `CreateRoleRequest` schema in `auth.yaml` does not appear to document a max length (not shown in snippet).

**Recommended brief amendment:**
> Pin the description limit: max 255 Unicode code points, trimmed, no other local refusal. Blank after trim means the description is omitted from the request body. State whether exactly 255 is allowed.

---

### 2.4 · The step's "cannot be deleted" warning is a strong UX commitment

**Issue:** OQ-T93-2 proposes the step says roles cannot be deleted because no endpoint exists (measured). This is a policy statement in the UI. If a delete endpoint is added later, the copy becomes false and must be updated. The brief should make this dependency explicit.

**Severity:** Medium — policy/dependency risk.

**Evidence:**
- OQ-T93-2: "the step says a role cannot be deleted (measured: no endpoint)".

**Recommended brief amendment:**
> Record the dependency: the warning is valid only while no role-deletion endpoint exists. Add a comment in the catalogue or code linking the warning to the measured absence of a delete endpoint, so a future addition is noticed.

---

### 2.5 · Independence from lookup actions needs clarification

**Issue:** AC6 says "One in flight; independent of the lookup's actions." This could mean two things: (a) the create-role action has its own guard unrelated to the lookup's `actionInFlight`, or (b) create-role and lookup actions can run concurrently. The existing `AccountLookup.tsx` uses a single `actionInFlight` ref for all lookup-related actions; a separate component likely needs its own guard.

**Severity:** Medium — behavioural ambiguity.

**Evidence:**
- AC6 wording.
- `AccountLookup.tsx` uses `actionInFlight` for lookup actions.

**Recommended brief amendment:**
> Clarify: `RoleCatalogue.tsx` has its own `createInFlight` guard. The create-role action does not block and is not blocked by the lookup's actions, because they operate on different resources. The only shared state is the access token.

---

### 2.6 · 201 success clears both fields, but failures keep them for retry

**Issue:** AC3 says 201 clears both fields; AC4 says failures keep them. This is a deliberate UX choice, but it should be explicit that the role name and description fields are cleared only on a confirmed 201, not on any other outcome (including 409, which might invite a different name rather than a retry of the same).

**Severity:** Low — UX clarity.

**Evidence:**
- AC3 and AC4 as stated.

**Recommended brief amendment:**
> State explicitly: on 201, clear both fields and their refusal flags; on 409, 403, 400, 500, or transport, keep the fields as-typed so the admin can correct and retry. The refusal flag is cleared only when the field becomes sendable or on a fresh 201.

---

### 2.7 · Census and pin consequences are extensive

**Issue:** The brief lists: client census (POST reader if body read, else streamed non-reader), T56 path `/admin/roles`, MFA scans, credential-shape `<Form>` count, key set, T28 if it gates. These need exact targets.

**Severity:** Low — mechanics, but easy to miss.

**Evidence:**
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` tracks non-reader client calls.
- `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56) pins method/path combinations.
- `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` has a `<Form>` render-site allowlist.
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:1240` pins the catalogue key set.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - Client census: add POST `/admin/roles` non-reader row for `RoleCatalogue.tsx` (streamed, body not read).
> - T56 pin: add POST `/admin/roles` row.
> - `<Form>` allowlist: add the create-role form in `RoleCatalogue.tsx`.
> - Key-set pin: add the new admin catalogue keys.
> - T28 gate scan: update expected count if `RoleCatalogue.tsx` gates affect it.

---

### 2.8 · The new component's placement in `AdminScreen.tsx` could affect focus and tab order

**Issue:** `RoleCatalogue.tsx` is rendered after `AccountLookup`. On arrival, focus goes to the heading. After a successful role creation, focus should go to the success line. The tab order will flow through the lookup and its actions before reaching the create-role form. This is acceptable but should be recorded.

**Severity:** Low — a11y/UX.

**Evidence:**
- `AdminScreen.tsx` currently renders `AccountLookup` then `ComplianceAccountActions`.

**Recommended brief amendment:**
> Record the intended tab order: heading → lookup form → lookup actions → role/template actions → role catalogue form. Assert that focus moves to the outcome line after create-role success.

---

### 2.9 · Description omission when blank needs precise definition

**Issue:** AC2 says description is "omitted when blank". Does "blank" mean empty after trim, or any falsy value? A description of only whitespace should probably be treated as blank and omitted.

**Severity:** Low — edge case.

**Evidence:**
- AC2: "description omitted when blank".

**Recommended brief amendment:**
> Define "blank" as "empty after trimming whitespace". The request body sends `{ name }` only when description is blank; otherwise `{ name, description }`.

---

### 2.10 · The snapshot is from the fields at step-open time, not Confirm time

**Issue:** Like T89, the role name (and description) should be snapshotted when the step opens, so typing after the step does not change what will be sent. The brief does not explicitly mention snapshotting the description.

**Severity:** Low — behavioural gap.

**Evidence:**
- AC2: "Snapshot at Create role".
- T89 snapshots `pendingRoleName` at step open.

**Recommended brief amendment:**
> State that both `name` and `description` are snapshotted when the step opens, and that typing after the step does not affect the pending request. Add a test case for this.

---

### 2.11 · There is no COMPLIANCE path to role creation

**Issue:** AC1 says COMPLIANCE none. This is consistent with R27 (ADMIN only), but the new component must be guarded by the ADMIN role check in `AdminScreen.tsx` and should not appear in COMPLIANCE's surface.

**Severity:** Low — coverage requirement.

**Evidence:**
- AC1 and R27.

**Recommended brief amendment:**
> Add an AC/test asserting that COMPLIANCE does not see `RoleCatalogue.tsx` or its form, and that no POST `/admin/roles` request is sent for COMPLIANCE.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T93-1 | Exact refusal set for role names | Needs explicit export and FU-T93-1 link. |
| OQ-T93-2 | Exact step copy and "cannot be deleted" warning | Needs pinning; depends on no-delete-endpoint measurement. |
| OQ-T93-3 | `RoleCatalogue.tsx` placement and list integration | Deferred to T94; no blocker. |
| OQ-T93-4 | Exact copy for transport/uncertain failures | Needs pinning. |

---

## 4 · Conclusion

T93 introduces a new global admin surface. The reuse of `isSendableRoleName` is the right call for consistency with T89, and the streamed non-reader POST is appropriate because the 201 body is unused. The biggest risks are the contract mismatch on 409/403/400 (finding 2.1), the strong "cannot be deleted" warning dependency (finding 2.4), and the ambiguity around independence from lookup actions (finding 2.5).

**Recommended verdict:** the brief can be frozen once finding 2.1 is resolved and findings 2.2–2.5, 2.7, and 2.10 are folded in as explicit constraints.
