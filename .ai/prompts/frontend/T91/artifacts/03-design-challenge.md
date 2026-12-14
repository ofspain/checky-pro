<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T91 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T91 — `assignRoleTemplate` (`tasks.md:163`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a second field and button beside an already crowded role-action area

T91 grants every role in a named template. It is structurally T89 again, but with a different endpoint and a separate namespace. The brief's big decision is OQ-T91-1: a **second** field for template names, because role names and template names may collide. The challenge is to add that field without making the admin lookup's action area unusable on mobile, and to keep the refusals, focus, and census bookkeeping consistent.

---

## 2 · Findings

### 2.1 · `auth.yaml` documents only `204` for `assignRoleTemplate`, but AC4 assumes `404`, `409`, and `403`

**Issue:** AC4 maps 404 → "no such template", 409 → MFA required on a role in the template, 403 → access denied, and other/transport → may-not-have. The contract at `contracts/api/auth.yaml:464-494` lists only a `204` response for `POST /admin/accounts/{accountUuid}/role-templates/{templateName}`. The generated client likewise exposes only `204`.

**Severity:** High — same contract mismatch as T89/T90; implementation would be guessing at status codes not documented in the contract.

**Evidence:**
- `auth.yaml` lines 477-494: only `responses: '204': description: Role template assigned`.
- Generated client `auth.ts` `assignRoleTemplate` operation: `responses: { 204: { … } }`.

**Recommended brief amendment:**
> Either (a) update `auth.yaml` to document 404, 409, and 403 with their problem types, or (b) record these as empirically measured (FU-T89-1 style) before implementation. Until then, AC4 is untestable against the contract.

---

### 2.2 · The second field needs its own refusal line

**Issue:** AC5 says "T89's refusals, on the template field, with their own line." The brief says reuse `isSendableRoleName` for the name check. That validates the same character/length rules, but the existing refusal key `admin.assignRoleNameRefused` reads "Enter a role name the server can take." A template-name field showing a role-name refusal is confusing.

**Severity:** Medium — copy/UX defect.

**Evidence:**
- `frontend/src/i18n/catalogue.ts` line 591: `assignRoleNameRefused: 'Enter a role name the server can take.'`
- AC5 explicitly calls for "their own line".

**Recommended brief amendment:**
> Add a distinct catalogue key `admin.assignRoleTemplateNameRefused` (e.g. "Enter a template name the server can take.") and wire the template field's refusal to it. Add this key to the key-set pin.

---

### 2.3 · Two fields create focus, Enter, and layout hazards

**Issue:** The brief says the template field has its own snapshot, Enter maps to Assign template, and Cancel returns focus to the template button. With two fields on the same screen:
- Which field gets focus after a lookup clears both?
- If the role field has focus and the admin presses Tab, where does focus go next?
- On a narrow viewport, two fields plus up to four buttons (Assign role, Remove role, Assign template, and eventually Remove template) may wrap awkwardly or push the result off-screen.

**Severity:** Medium — a11y and mobile UX.

**Evidence:**
- `agents.md` requires every screen to be keyboard-operable and mobile-first.
- The existing `AccountLookup.tsx` already renders the role field + two buttons under the action buttons.

**Recommended brief amendment:**
> Record the tab order and focus behaviour: both fields are cleared on lookup; Tab moves from the role field to its buttons, then to the template field and its buttons; Enter in each field opens that field's step. Consider a visual grouping (e.g., labels) so the two namespaces are not mistaken for one another.

---

### 2.4 · The 409 line is long and specific

**Issue:** OQ-T91-2 proposes: "A role in template {{templateName}} needs an authenticator app set up on account {{accountUuid}} first. Nothing was assigned." This is a long line that must fit in the status region and be announced by a screen reader. The "Nothing was assigned" clause relies on measured atomicity of the 409.

**Severity:** Low-Medium — copy/announcement risk.

**Evidence:**
- AC4 requires this exact mapping.
- The line contains two sentences, which is longer than most admin outcome lines.

**Recommended brief amendment:**
> Pin the exact catalogue key and sentence, and add an AC asserting the line is rendered in full in the live region without truncation.

---

### 2.5 · Census and pin consequences are extensive

**Issue:** The brief lists: client census POST non-reader; T56 path `…/role-templates/{templateName}`; T28 gate count; MFA-copy scans for the 409 line; credential-shape `<Form>` count 3; key set. These touch several existing tests and need explicit targets.

**Severity:** Low — mechanics, but easy to miss.

**Evidence:**
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:1240` pins the catalogue key set; T91 will add roughly 10 new `admin.*` keys.
- `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` has a `<Form>` render-site allowlist; `AccountLookup.tsx` will gain a third `<Form>`.
- `AccountLookup.tsx` comments cite T28's gate scan for the `OFFERED` predicates.

**Recommended brief amendment:**
> Specify exactly which tests must change:
> - `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`: add POST `/admin/accounts/{accountUuid}/role-templates/{templateName}` non-reader row for `AccountLookup.tsx`.
> - `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`: add the new T56 path/method.
> - `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`: add the new catalogue keys to the admin key-set pin.
> - `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`: update the `<Form>` count/allowlist for the third form in `AccountLookup.tsx`.

---

### 2.6 · Re-using `isSendableRoleName` for templates assumes the same server limits

**Issue:** The brief says "`isSendableRoleName` reused for the name check (same server limits, measured)." This is plausible but should be recorded as a measured fact, because template names live in a different table/namespace and could have different limits.

**Severity:** Low.

**Evidence:**
- `AccountLookup.tsx` line 35-38: `UNSENDABLE_ROLE_NAME = /[/\\%;]/` and length ≤ 64.
- `auth.yaml` `templateName` parameter is a plain `string` with no documented pattern.

**Recommended brief amendment:**
> Record the measurement that confirms template names share the same path-unsafe characters and 64-character limit as role names. If they differ, add a separate validator.

---

### 2.7 · The shared guard and `loadRoles` behaviour is correct but implicit

**Issue:** The brief says "The step, guard, re-read and supersession are T89's." This is the right reuse, but it should be explicit that `assignRoleTemplate`:
- increments `generation` in `confirmAction`;
- calls `loadRoles(target)` on 204 and non-401 failures;
- is blocked by and blocks other actions via `actionInFlight`;
- has its step superseded by a new lookup.

**Severity:** Low.

**Evidence:**
- `AccountLookup.tsx` already handles `assignRole` and `removeRole` this way.

**Recommended brief amendment:**
> State explicitly that `assignRoleTemplate` uses the same guard, generation, and re-read pattern as `assignRole`, and add an AC for supersession.

---

### 2.8 · Template name encoding must be asserted

**Issue:** Like T89's `roleName`, `templateName` is a path parameter. The generated client should encode it, but the brief does not mention asserting this.

**Severity:** Low.

**Evidence:**
- T89's test asserts encoding for spaces and Unicode in role names.
- `auth.yaml` `templateName` is a plain string path param.

**Recommended brief amendment:**
> Add an AC or test case that asserts the rendered request path encodes template names containing spaces and non-ASCII characters.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T91-2 | Exact copy for step, success, 409 | Needs pinning; the 409 line is long and specific. |
| OQ-T91-3 | Not on DELETED | Acceptable if recorded; follows T89. |

---

## 4 · Conclusion

T91 is straightforward in code — it clones T89's pattern for a different path — but it adds a second input field to an already busy screen and creates a long tail of census and pin updates. The biggest design risks are the contract mismatch on 404/409/403 (finding 2.1), the need for a distinct template-field refusal line (finding 2.2), and the mobile/focus UX of two fields (finding 2.3).

**Recommended verdict:** the brief can be frozen once finding 2.1 is resolved and findings 2.2–2.5 are folded in as explicit constraints. OQ-T91-1 (the second field) is a defensible design decision given the namespace collision risk.
