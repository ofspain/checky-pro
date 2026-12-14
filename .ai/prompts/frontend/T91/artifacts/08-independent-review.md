<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T91 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T91 — `assignRoleTemplate` (`tasks.md:163`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_assignRoleTemplate_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3061 / 3061 passed**, 75 files |
| `python3 -I .ai/prompts/frontend/T91/artifacts/07-mutation-harness.py` | **27 / 29 killed**, canary killed, **2 predicted equivalent survivors**, 0 broken, 0 disagreements |

The whole-suite count is 3061 / 3061, up by 28 tests from the T90 baseline of 3033, which matches the new T91 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx`

- Added `assignRoleTemplate` to `ActionName` and `OFFERED`/`KEYS`/`MESSAGE_ID`.
- Introduced a `RoleAction` union (`assignRole` | `removeRole` | `assignRoleTemplate`) and `isRoleAction()` helper, replacing the previous two `||` chains so a fourth role action cannot be missed.
- Added a second field state: `templateName`, `templateNameRefused`, plus the existing `roleName`/`pendingRoleName`/`roleNameRefused`.
- `openRoleStep(action: RoleAction)` now selects the correct field and refusal setter based on `forTemplate`, reusing `isSendableRoleName` for both namespaces.
- The template field and "Assign template" button render only when `OFFERED.assignRoleTemplate(account)` is true.
- `confirmAction` dispatches `assignRoleTemplate` to a literal streamed `POST '/admin/accounts/{accountUuid}/role-templates/{templateName}'`.
- Role actions (204) keep the account visible and re-read roles via `loadRoles(target)`; other actions keep the existing 200-body behaviour.
- `submit()` clears both the role and template fields and their refusals on every lookup.

### 2.2 `ComplianceAccountActions.tsx`

- Unchanged. COMPLIANCE never sees the lookup and therefore never reaches `assignRoleTemplate`.

### 2.3 Catalogue additions

- Template-specific keys: `admin.assignTemplateLabel`, `admin.assignTemplateAction`, `admin.assignTemplateConfirmMessage`, `admin.assignTemplateCancelAction`, `admin.assignTemplateConfirmAction`, `admin.assignTemplateSubmitting`, `admin.assignTemplateSucceededMessage`, `admin.assignTemplateNotFoundMessage`, `admin.assignTemplateForbiddenMessage`, `admin.assignTemplateConflictMessage`, `admin.assignTemplateFailedMessage`, `admin.assignTemplateNameRefused`.
- The 409 conflict message ends with "Nothing was assigned." to reflect measured atomicity.

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with a non-reader row for `AccountLookup.tsx` POST `/admin/accounts/{accountUuid}/role-templates/{templateName}`.
- T56 pin updated with the new role-templates path.
- `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` key-set pin updated with the new admin catalogue keys.
- `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` `<Form>` allowlist updated for the third form in `AccountLookup.tsx`.

## 3 · Test manifest

The named suite contains **28 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees template field+Assign template on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no lookup, field, button, or requests |
| AC2 | 3 | Assign template opens its own step naming template and account; focus on Cancel; Confirm sends snapshot from template field; typing after step does not change it; Cancel returns focus to Assign template; Enter in template field opens template step, Enter in role field opens role step |
| AC3 | 2 | 204 shows holds line, account kept, roles re-read; success copy and 409 copy pinned by value |
| AC4 | 5 | 404, 409, 403, 500, transport each show their line, keep account, re-read only if roles may now be held; no server text |
| AC5 | 3 | Empty/backslash/semicolon/dot/65-chars refused with template line; role field not marked; sendable template clears own refusal; name trimmed and encoded |
| AC6 | 5 | One action in flight blocks role actions both ways; new lookup supersedes and clears both fields and refusal; no key name leaks; T91 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 `isRoleAction()` helper prevents missed predicates

Consolidating the role-action check into one type guard means a future action (e.g., T92 removeRoleTemplate) only needs to be added in one place to get the correct 204/re-read behaviour. Rows 13 and 14 of the harness exercise this.

### 4.2 Separate fields and separate refusal flags

The implementation correctly keeps role and template namespaces distinct. A template refusal marks only the template field and shows only the template refusal line; the role field is unaffected (AC5).

### 4.3 Single `openRoleStep` with per-field selection

The same helper handles snapshot, validation, and refusal for all three role actions. The `forTemplate` branch selects the right field and setter, avoiding duplicated logic.

### 4.4 409 atomicity reflected in copy

The conflict message explicitly says "Nothing was assigned.", matching the measured backend behaviour. The test pins both success and conflict messages by value.

### 4.5 Both fields cleared on supersession

AC6 asserts that a new lookup clears both the role and template fields, so stale input never waits beside a different account.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about a distinct refusal line, focus/Enter behaviour, and census updates are all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 26 / 26 killable regressions killed

The harness covers:

- **Availability (TR-T91-1 to -5):** Assign template offered nowhere, on DELETED, only on ACTIVE, not on ACTIVE, COMPLIANCE gets lookup.
- **Field isolation (TR-T91-6 to -10):** template step reads role field, template refusal marks role field, role refusal marks template field, template refusal shows role line, template field never marked invalid.
- **Step/dispatch (TR-T91-11 to -14, -19, -24):** Enter opens role step, Assign template opens Assign role's step, sends to roles path, template 204 not success, Cancel returns focus nowhere, step message is Assign role's.
- **Template interpolation (TR-T91-15 to -16, -25 to -26):** step names no template, lines name no template, 409 drops "Nothing was assigned", success copy says "was assigned".
- **Lookup clearing (TR-T91-17 to -18):** lookup leaves template name/refusal.
- **Copy mapping (TR-T91-20 to -23):** 409 is failed line, 404 is Assign role's line, 403 is not-found line, busy line is Assign role's.
- **Guard (TR-T91-27):** Assign template ignores in-flight guard.
- **Predicted/equivalent survivors (TR-T91-28 to -29):** Cancel/Confirm key swapped for Assign role's words.
- **Pass 2 (TR-T91-30):** sendable name never clears its refusal.

### 6.2 Equivalent survivors

- **TR-T91-28 equivalent:** Cancel key swapped for Assign role's. Both say "Cancel".
- **TR-T91-29 equivalent:** Confirm key swapped for Assign role's. Both say "Assign".

### 6.3 Independent run result

- **27 / 29 regressions killed** (including the canary TR-T91-1).
- **2 predicted equivalent survivors**: TR-T91-28 and TR-T91-29 swap the Cancel and Confirm keys for Assign role's words; both words match ("Cancel" and "Assign"), so no observable change.
- **0 broken mutants**.
- **0 expectation disagreements**.

This matches the Phase 7 report exactly.

## 7 · Conclusion

T91's implementation cleanly adds a second field for template names without duplicating the role-action machinery. The `isRoleAction()` helper is the key structural improvement, making the code safer for T92. The named suite is comprehensive and the whole suite remains green at 3061 / 3061.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3061 / 3061 |
| **Harness (independent run)** | 27 / 29 killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
