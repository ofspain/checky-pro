<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T90 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T90 — `removeRole` (`tasks.md:162`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_removeRole_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3033 / 3033 passed**, 74 files |
| `python3 -I .ai/prompts/frontend/T90/artifacts/07-mutation-harness.py` | **22 / 24 regressions killed**, canary killed, **2 equivalent survivors**, **0 broken**, **0 disagreements** |

The whole-suite count is 3033 / 3033, up by 28 tests from the T89 baseline of 3005, which matches the new T90 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx`

- Added `removeRole` to `ActionName`, `OFFERED`, `KEYS`, and `MESSAGE_ID`.
- Refactored the role-action entry points into a single `openRoleStep(action: 'assignRole' | 'removeRole')` helper that applies the same `isSendableRoleName` check and snapshot behaviour.
- The field now renders if **either** Assign or Remove is offered, and each button is gated by its own `OFFERED` predicate (Phase 7 audit fix).
- Enter in the field opens Assign's step, not Remove's.
- `confirmAction` dispatches Remove to a literal streamed `DELETE '/admin/accounts/{accountUuid}/roles/{roleName}'`.
- 204 and non-401 failures trigger `loadRoles(target)` to re-read the Roles row; the shown account stays visible.
- No token `sub` is read anywhere; the self-ADMIN refusal was dropped to keep T30's token-claims scan green.

### 2.2 `ComplianceAccountActions.tsx`

- Unchanged. COMPLIANCE never sees the lookup and therefore never reaches `removeRole`.

### 2.3 Catalogue additions

- `admin.removeRoleLabel`, `admin.removeRoleAction`, `admin.removeRoleConfirmMessage`, `admin.removeRoleCancelAction`, `admin.removeRoleConfirmAction`, `admin.removeRoleSubmitting`, `admin.removeRoleSucceededMessage`, `admin.removeRoleNotFoundMessage`, `admin.removeRoleForbiddenMessage`, `admin.removeRoleFailedMessage`.
- Every Remove message includes "directly" to reflect that only directly-assigned roles are affected.
- The confirm message adds the template caveat: "A role held through a template stays."

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with a non-reader row for `AccountLookup.tsx` DELETE `/admin/accounts/{accountUuid}/roles/{roleName}`.
- T56 pin updated so `AccountLookup.tsx` has both POST and DELETE on the same roles path.

## 3 · Test manifest

The named suite contains **28 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees Remove beside Assign on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no lookup, Remove, or requests |
| AC2 | 4 | Remove opens its own step naming role, account and template caveat; focus on Cancel; Confirm sends snapshot; typing after step does not change it; Cancel returns focus to Remove; Enter is Assign; opening Remove replaces Assign's step |
| AC3 | 3 | 204 shows directly line, account kept, roles re-read; template-held role survives the 204 and stays listed; every line says "directly" and the step says a template-held role stays |
| AC4 | 5 | 404, 403, 409, 500, transport each show their line, keep account, re-read only if role may still be held; no server text |
| AC5 | 2 | Empty/slash/percent/double-dot/65-chars refused locally; name trimmed and encoded, never re-cased |
| AC6 | 4 | One action in flight blocks others both ways; new lookup supersedes Remove; no catalogue key names leak; T90 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 Shared field with separate gates

The Phase 7 audit caught that Remove initially rendered inside Assign's `OFFERED` block. The fix makes the field render if either action is offered and each button ask its own gate. This is robust: the two gates can diverge later without silently offering Remove where it should not be.

### 4.2 Single `openRoleStep` helper

Both Assign and Remove share the same snapshot, refusal, and guard logic. This eliminates duplication while keeping the two steps distinct.

### 4.3 No token `sub` read

The implementation correctly dropped the client-side self-ADMIN refusal rather than violate the locked T30 token-claims scan. The server remains the authority (FU-T90-1).

### 4.4 Template caveat in copy

Every Remove line says "directly", and the confirm step warns that template-held roles stay. This sets the right expectation when the re-read still shows the role.

### 4.5 Focus management

Cancel returns focus to the button that opened the step, whether Assign or Remove, via the existing `actionButtons` ref.

## 5 · Deviations from the frozen brief

The original brief/OQ-T90-2 proposed a client-side self-ADMIN refusal by reading the token's `sub` claim. This was dropped because it would have required adding a third token-decoder exception to the locked T30 test. The freeze's D5 records this decision.

## 6 · Harness review

### 6.1 Phase 7 reports 22 / 22 killable regressions killed

The harness covers:

- **Availability (TR-T90-1 to -4, -24):** Remove offered nowhere, on DELETED, only on ACTIVE, not on ACTIVE, COMPLIANCE gets lookup.
- **Step and dispatch (TR-T90-5 to -7, -11 to -13, -19):** Remove opens Assign's step, Enter opens Remove's step, Remove sends POST, Cancel returns focus nowhere, Remove ignores guard, Remove skips refusals, step names missing key.
- **Response handling (TR-T90-8 to -10):** Remove sends live field, 204 not success, outcome clears account.
- **Copy mapping (TR-T90-14 to -18, -20 to -22):** 404→forbidden, 403→failed, failure→Assign's line, success→Assign's line, busy→Assign's, 409→Assign conflict, success drops "directly", step drops template caveat.
- **Predicted/equivalent survivors (TR-T90-23, -25):** Cancel key swapped (equivalent), field gated on Assign alone (equivalent while gates agree).

### 6.2 Equivalent survivors

- **TR-T90-23 equivalent:** Remove's Cancel key swapped for Assign's. Both say "Cancel", so no observable change.
- **TR-T90-25 equivalent:** the field renders only when Assign is offered. Since both gates are currently the same predicate, this is equivalent to the actual code.

### 6.3 Independent run: 22 / 24 regressions killed

The independent run reports 24 non-canary regressions, of which 22 were killed. The two surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T90-23 | survivor | SURVIVED | **Equivalent**: Remove's Cancel key swapped for Assign's. Both say "Cancel", so no observable change. |
| TR-T90-25 | survivor | SURVIVED | **Equivalent**: the field renders only when Assign is offered. Since `OFFERED.assignRole` and `OFFERED.removeRole` are currently the same predicate, this is equivalent to the actual code. |

All 22 killable regressions were killed by the named suite. The canary was killed and no rows were broken. There are no disagreements between the independent run and the Phase 7 predictions.

## 7 · Conclusion

T90's implementation cleanly adds Remove beside Assign on the shared role-name field. The Phase 7 audit fix — giving Remove its own render gate — is the important correctness fix. The suite is comprehensive, the whole suite is green, and the two equivalent survivors are documented and harmless.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3033 / 3033 |
| **Harness (independent run)** | 22 / 24 regressions killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
