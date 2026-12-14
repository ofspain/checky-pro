<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T92 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T92 — `removeRoleTemplate` (`tasks.md:164`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_removeRoleTemplate_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3089 / 3089 passed**, 76 files |
| `python3 -I .ai/prompts/frontend/T92/artifacts/07-mutation-harness.py` | **23 / 26 killed**, canary killed, **3 predicted equivalent survivors**, 0 broken, 0 disagreements |

The whole-suite count is **3089 / 3089**, up by 28 tests from the T91 baseline of 3061, which matches the new T92 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx`

- Added `removeRoleTemplate` to `ActionName`, `RoleAction`, and `isRoleAction()`.
- Added `removeRoleTemplate` to `OFFERED` with its own gate (`shown.status !== 'DELETED'`), matching `assignRoleTemplate` today.
- Added `removeRoleTemplate` keys to `KEYS` and `MESSAGE_ID`.
- The template field now renders if either template action is offered (`OFFERED.assignRoleTemplate || OFFERED.removeRoleTemplate`), and each button asks its own gate (T90's Phase 7 lesson).
- `openRoleStep` now treats both `assignRoleTemplate` and `removeRoleTemplate` as template actions (`forTemplate`), reusing the same `templateName` field and refusal flag.
- `confirmAction` adds a literal streamed `DELETE '/admin/accounts/{accountUuid}/role-templates/{templateName}'`.
- The 204 and non-401 failure paths re-read roles via `loadRoles(target)`.
- `submit()` clears both role and template fields and their refusals.

### 2.2 `ComplianceAccountActions.tsx`

- Unchanged. COMPLIANCE never sees the lookup and therefore never reaches `removeRoleTemplate`.

### 2.3 Catalogue additions

- Remove-template-specific keys: `admin.removeTemplateAction`, `admin.removeTemplateConfirmMessage`, `admin.removeTemplateCancelAction`, `admin.removeTemplateConfirmAction`, `admin.removeTemplateSubmitting`, `admin.removeTemplateSucceededMessage`, `admin.removeTemplateNotFoundMessage`, `admin.removeTemplateForbiddenMessage`, `admin.removeTemplateFailedMessage`.
- The step message explicitly states that a role held directly or through another template survives.

### 2.4 Census and pin updates

- Client census updated with DELETE `/admin/accounts/{accountUuid}/role-templates/{templateName}` non-reader row for `AccountLookup.tsx`.
- T56 pin updated with a third DELETE row for the role-templates path.
- `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` key-set pin updated with the new admin catalogue keys.

## 3 · Test manifest

The named suite contains **28 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees Remove template beside Assign template on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no access. |
| AC2 | 4 | Own step from current field value after cancelled Assign step; Cancel returns focus to Remove template; Enter in template field stays Assign template; Remove step replaces open Assign step. |
| AC3 | 3 | 204 shows no-longer line, account kept, roles re-read; role held directly survives; step and success copy pinned. |
| AC4 | 5 | 404, 403, 409, 500, transport each show their line, keep account, re-read only on 500/transport; 409 mapped to failed line defensively. |
| AC5 | 3 | Empty/slash/percent/dots/65-chars refused with template line; template field marked; sendable value trimmed and encoded. |
| AC6 | 5 | Mutual guard with Assign role and Assign template; supersession clears template field; no key leaks; `tasks.md` record asserted. |

## 4 · Notable implementation strengths

### 4.1 `isRoleAction()` now covers all four role actions

The helper added in T91 pays off immediately: T92 only had to add one string to the union and one clause to the type guard. The shared 204/re-read behaviour is automatic.

### 4.2 Separate gates for shared field

The template field renders if either template action is offered, but each button asks its own `OFFERED` predicate. This avoids the T90 Phase 7 defect where Remove was accidentally inside Assign's gate.

### 4.3 Enter mapping is explicit and tested

AC2's "Enter in the template field is Assign template" is preserved and explicitly asserted, even though a second template button now exists. The test kills any regression that would make Enter open Remove template.

### 4.4 409 handled defensively

Although the contract only documents 204 and the backend never produced 409 in measurement, the frontend maps it to the failed line rather than crashing or leaking server text.

### 4.5 Step copy reflects measured semantics

The step message explains that roles held directly or through another template survive, matching the measured backend behaviour and avoiding a misleading "all roles removed" implication.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about contract mismatch, Enter mapping, gate visibility, and census updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 21 / 21 killable regressions killed

The harness covers:

- **Availability (TR-T92-1 to -5):** Remove template offered nowhere, on DELETED, only on ACTIVE, not on ACTIVE, COMPLIANCE gets lookup.
- **Field/step isolation (TR-T92-6 to -10, -16, -19):** template step reads role field, template refusal marks role field, role refusal marks template field, template refusal shows Assign template line, template field never marked invalid, step names no template, Cancel returns focus nowhere.
- **Dispatch/path (TR-T92-11 to -14):** Enter opens Remove template (negative), Assign template opens Remove template's step, Remove template sends to roles path, Remove template 204 not success.
- **Copy mapping (TR-T92-15, -17 to -18, -20 to -23):** lines name no template, lookup leaves template name/refusal, 404/403/409/500 each mapped to correct line.
- **Guard (TR-T92-24 to -27):** mutual in-flight guard, Assign role/Remove role/Assign template/Remove template block each other.
- **Supersession (TR-T92-26/27 pass 2):** generation check skipped, sendable check skipped.
- **Predicted/equivalent survivors (TR-T92-23 to -25):** field gated on Assign template alone, Remove template riding on Assign template's gate, Cancel uses Assign template's key.

### 6.2 Equivalent survivors

- **TR-T92-23:** The field gated on `assignRoleTemplate` alone. Equivalent because both gates are `!== 'DELETED'` today.
- **TR-T92-24:** Remove template riding on `assignRoleTemplate`'s gate. Equivalent for the same reason.
- **TR-T92-25:** Cancel uses Assign template's cancel key. Equivalent because both keys carry the word "Cancel".

These are kept so a future divergence in gates or copy is caught, not missed.

### 6.3 Independent run result

- **23 / 26 regressions killed** (including the canary TR-T92-1).
- **3 predicted equivalent survivors**: TR-T92-23, TR-T92-24, and TR-T92-25. Two gate-swap rows are equivalent because `assignRoleTemplate` and `removeRoleTemplate` share the same `!== 'DELETED'` gate today; the Cancel-key swap is equivalent because both actions use the word "Cancel".
- **0 broken mutants**.
- **0 expectation disagreements**.

This matches the Phase 7 report exactly.

## 7 · Conclusion

T92's implementation is a clean symmetric extension of T91. The shared template field with separate gates is the right design, and the `isRoleAction()` helper makes the addition low-risk. The named suite is comprehensive, the whole suite remains green at 3089 / 3089, and Phase 7's harness results are strong.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3089 / 3089 |
| **Harness (independent run)** | 23 / 26 killed, canary killed, 3 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
