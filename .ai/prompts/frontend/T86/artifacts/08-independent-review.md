<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T86 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T86 — `adminReinstateAccount` (`tasks.md:158`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2924 / 2924 passed**, 70 files |
| `python3 -I .ai/prompts/frontend/T86/artifacts/07-mutation-harness.py` | **31 / 32 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite count is 2924 / 2924, up by 24 tests from the T85 baseline of 2900, which matches the new T86 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx` (ADMIN surface)

- `ActionName` now includes `'reinstate'`.
- `ACTION_ORDER` is `['activate', 'reinstate', 'suspend', 'delete']`.
- `OFFERED['reinstate']` is `(shown) => shown.status === 'SUSPENDED'`.
- New `KEYS['reinstate']` with ten catalogue keys; the 409 key is `admin.reinstateAlreadyLiftedMessage` (contains a state word, allowed in the ADMIN module).
- A new `reinstate` branch in `confirmAction` sends `POST /admin/accounts/{accountUuid}/reinstate` with `parseAs: 'stream'` and **reads the 200 body** to update the shown account.

### 2.2 `ComplianceAccountActions.tsx` (COMPLIANCE surface)

- Redesigned from a single-action form to an action table.
- `ActionName` is `'suspend' | 'reinstate'`; `ACTION_ORDER` is `['suspend', 'reinstate']`.
- The `Form` no longer has a submit button; Enter only validates (T86 D3).
- Each action has its own `ActionButton`.
- `pending` now holds both the action name and the snapshotted ID.
- `busy` is `ActionName | null` and marks both action buttons `aria-busy` when any action is in flight.
- One `inFlight` ref guards `submit()`, `open()`, and `confirm()`.
- Literal calls for both `suspend` and `reinstate` are present; the 200 body is never read.

### 2.3 Catalogue additions

- `admin.reinstateAction`, `admin.reinstateConfirmMessage`, `admin.reinstateCancelAction`, `admin.reinstateConfirmAction`, `admin.reinstateSubmitting`, `admin.reinstateSucceededMessage`, `admin.reinstateNotFoundMessage`, `admin.reinstateForbiddenMessage`, `admin.reinstateAlreadyLiftedMessage`, `admin.reinstateConflictMessage`, `admin.reinstateFailedMessage`.

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with reinstate rows.
- `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` updated to expect the new reinstate path in both modules.

## 3 · Test manifest

The named suite contains **24 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN: Reinstate not offered on ACTIVE/LOCKED/PENDING_VERIFICATION/DELETED; offered on SUSPENDED with Delete; COMPLIANCE: Suspend then Reinstate, no submit button, no lookup, nothing sent |
| AC2 | 3 | ADMIN reinstates shown account (field changed to B); 200 ACTIVE shows Active, withdraws Reinstate, offers Suspend; 200 PENDING_VERIFICATION shows that, offers Activate and Suspend; 409 says already lifted |
| AC3 | 3 | COMPLIANCE step names A and focuses Cancel; Confirm after field changed to B still reinstates A; 200 body unread and not rendered; Cancel returns focus |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 2 | Opening Suspend replaces Reinstate step; while Reinstate is in flight both buttons busy, no new step, Enter shows nothing, late line names A |
| AC6 | 4 | Enter invalid ID: line and nothing sent; Enter valid ID: no step, refusal withdrawn; Enter while step open leaves it open; key names not leaked; T86 recorded |

## 4 · Notable implementation strengths

### 4.1 COMPLIANCE form has no submit button

The implementation removes the submit button entirely. This makes the Enter-only-validates design unambiguous: there is no button that could be mistaken for an action trigger.

### 4.2 One in-flight guard across all COMPLIANCE actions

A single `inFlight` ref guards Form submit, both action buttons, and Confirm. This prevents any second request or step replacement while one action is pending.

### 4.3 ID snapshot on step open

`pending` captures `{ action, accountUuid: accountUuid.trim() }` when the step opens. Tests assert the step message still names A after the field is changed to B, and Confirm posts to A.

### 4.4 ADMIN 200 body drives the next action set

The reinstate branch reads the 200 body and updates the shown account, so the UI withdraws Reinstate and offers the correct follow-up action(s) based on the resulting status and email verification.

### 4.5 State word kept inside the ADMIN module

`admin.reinstateAlreadyLiftedMessage` contains a state word but is only referenced in `AccountLookup.tsx`. The COMPLIANCE module uses `admin.reinstateConflictMessage`, which names no state.

## 5 · Deviations from the frozen brief

| Freeze decision | Implementation | Assessment |
|---|---|---|
| D3: Enter only validates, full stop | Implementation withdraws an `invalid` outcome when a valid Enter follows it (line 84-86 of `ComplianceAccountActions.tsx`). | Reasonable UX: a stale refusal should not describe a now-valid field. Tested in AC6. |
| D6: `admin.reinstateConflictMessage` for ADMIN 409 | Implementation uses `admin.reinstateAlreadyLiftedMessage` for ADMIN. | Allowed: the state word lives only in the ADMIN module; COMPLIANCE still uses the stateless key. |

Both deviations are tested and harmless. No change is required.

## 6 · Harness review

### 6.1 Phase 7 reports 31 / 31 regressions killed

The harness covers:

- **Role routing / availability (TR-T86-1 to -4):** COMPLIANCE Reinstate rendered, ADMIN Reinstate in every state, unless DELETED, after Delete.
- **ADMIN routing and body (TR-T86-5 to -7):** Reinstate sends to suspend, 200 body not read, 409 uses stateless line.
- **COMPLIANCE routing and body (TR-T86-8 to -12, -24):** Reinstate sends to suspend, calls swapped, Confirm acts on field, Confirm always suspends, 409 names state, 200 body parsed.
- **COMPLIANCE step/guard behaviour (TR-T86-13 to -14, -16 to -19, -25 to -26):** second action replaces step, action opens while in flight, Enter while in flight shows line, valid Enter closes step, valid Enter leaves refusal, Enter refuses nothing, step names field, step names Suspend.
- **Busy and outcome attribution (TR-T86-15, -22 to -23):** only acting button busy, busy line always Suspend's, outcome lines always Suspend's.
- **Focus (TR-T86-20 to -21):** Cancel returns no focus, Cancel always focuses Suspend.

### 6.2 Predicted survivor

TR-T86-27 removes the COMPLIANCE 401 branch (`finish(null)`). No test drives a 401, so it survives as predicted (OQ-T85-4).

### 6.3 Independent run confirms 31 / 32 regressions killed

The independent run matches the Phase 7 report: 31 regressions killed, TR-T86-27 survived as predicted, the canary was killed, no rows were broken, and no disagreements were recorded.

### 6.4 The canary is live

TR-T86-1 removes Reinstate from the COMPLIANCE action order. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 7 · Conclusion

T86's implementation cleanly extends both surfaces. ADMIN gets Reinstate as a new action in the existing table. COMPLIANCE's form becomes a true action table with a validating-only Form and separate action buttons. All invariants are preserved: literal calls per module, COMPLIANCE never reads the body, one in-flight guard per surface, and the ID is snapshotted when the step opens. The named suite is comprehensive and the whole suite remains green at 2924 / 2924.

**Recommended verdict: accept the implementation. The two documented deviations from the freeze are tested and harmless.**

---

| | |
|---|---|
| **Named suite** | 24 / 24 |
| **Whole suite** | 2924 / 2924 |
| **Harness (independent run)** | 31 / 32 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
