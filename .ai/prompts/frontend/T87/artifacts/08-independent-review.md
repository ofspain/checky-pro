<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T87 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T87 — `adminUnlockAccount` (`tasks.md:159`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminUnlockAccount_matchesRoleMatrix.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2946 / 2946 passed**, 71 files |
| `python3 -I .ai/prompts/frontend/T87/artifacts/07-mutation-harness.py` | **18 / 21 regressions killed**, canary killed, **2 predicted survivors**, **1 equivalent row**, **0 broken** |

The whole-suite count is 2946 / 2946, up by 22 tests from the T86 baseline of 2924, which matches the new T87 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx` (ADMIN surface)

- `ActionName` now includes `'unlock'`.
- `ACTION_ORDER` is `['activate', 'reinstate', 'unlock', 'suspend', 'delete']`.
- `OFFERED['unlock']` is `(shown) => shown.status === 'LOCKED'`.
- New `KEYS['unlock']` with ten catalogue keys, all naming the operation and none naming a state.
- A new `unlock` branch in `confirmAction` sends `POST /admin/accounts/{accountUuid}/unlock` with `parseAs: 'stream'` and **reads the 200 body** to update the shown account to whatever status the server returned.

### 2.2 `ComplianceAccountActions.tsx` (COMPLIANCE surface)

- `ActionName` extended to `'suspend' | 'reinstate' | 'unlock'`.
- `ACTION_ORDER` is `['suspend', 'reinstate', 'unlock']`.
- New `KEYS['unlock']` using the same keys as ADMIN.
- New `unlock` branch in `confirm` with a literal `POST /admin/accounts/{accountUuid}/unlock`; the 200 body is never read.
- The existing single `inFlight` ref and `busy` state now guard three actions.

### 2.3 Catalogue additions

- `admin.unlockAction`, `admin.unlockConfirmMessage`, `admin.unlockCancelAction`, `admin.unlockConfirmAction`, `admin.unlockSubmitting`, `admin.unlockSucceededMessage`, `admin.unlockNotFoundMessage`, `admin.unlockForbiddenMessage`, `admin.unlockConflictMessage`, `admin.unlockFailedMessage`.
- The success and failure lines are phrased as "Any lockout on account ... has been cleared" / "may not have been cleared", true regardless of whether the account was locked.

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with unlock rows.
- `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` updated to expect the new unlock path in both modules.
- T85 and T86 COMPLIANCE-matrix cases updated to expect `[Suspend, Reinstate, Unlock]`.

## 3 · Test manifest

The named suite contains **22 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN: Unlock not offered on ACTIVE/SUSPENDED/PENDING_VERIFICATION/DELETED; offered on LOCKED with Suspend/Delete; COMPLIANCE: Suspend/Reinstate/Unlock, no lookup |
| AC2 | 2 | ADMIN unlocks shown account (field changed to B); 200 ACTIVE withdraws Unlock; 200 SUSPENDED shows that status and offers Reinstate; same success line |
| AC3 | 3 | COMPLIANCE step names A after field changed to B; 200 body unread and not rendered for both ACTIVE and LOCKED bodies; Cancel returns focus |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 2 | Opening Suspend replaces Unlock step; while Unlock in flight all three buttons busy, no new step opens, late line names A |
| AC6 | 3 | No key name leaks; success copy does not say "unlocked" and matches the decided phrase; T87 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 Success copy is held by its own test

AC6 includes a test that asserts the exact success phrase and denies the word "unlocked". This prevents a future rewrite from turning "Any lockout ... has been cleared" into "was unlocked", which would pass every other case because they all read the catalogue.

### 4.2 ADMIN handles a non-ACTIVE 200

AC2 tests a 200 that returns `SUSPENDED` (lock cleared elsewhere, then suspended). The implementation updates the shown account, withdraws Unlock, and offers Reinstate. This proves the 200 body is read and the UI reacts to the returned status.

### 4.3 COMPLIANCE success line is identical for both ACTIVE and LOCKED 200 bodies

AC3's `it.each` covers both `ACTIVE` and `LOCKED` 200 bodies and asserts the same `unlockSucceededMessage` line, proving the line does not depend on the body.

### 4.4 Three-action busy state is mutual

AC5 asserts all three COMPLIANCE action buttons have `aria-busy="true"` while Unlock is in flight, and that pressing any of them opens no step. This confirms the single guard scales to three actions.

### 4.5 State words are absent from all unlock keys

Every unlock catalogue key names the operation or the ID, never the account's state. This satisfies L4 and D-033 for the COMPLIANCE surface.

## 5 · Harness review

### 5.1 Phase 7 reports 18 / 18 killable regressions killed

The harness covers:

- **Role routing / availability (TR-T87-1 to -4, -20):** COMPLIANCE Unlock rendered, ADMIN Unlock in every state, on ACTIVE too, after Suspend, COMPLIANCE order.
- **ADMIN routing and body (TR-T87-5 to -7):** Unlock sends to reinstate, 200 body not read, success reported as may-not-have.
- **COMPLIANCE routing and body (TR-T87-8 to -9):** Unlock sends to reinstate, 200 body parsed.
- **COMPLIANCE key attribution (TR-T87-10 to -15, -21 to -22):** 409/buy/404/403/failed/confirm message swapped to another action's key, Cancel always focuses Reinstate, Cancel key missing.
- **Copy (TR-T87-16):** success copy changed to "was unlocked".
- **ADMIN key attribution (TR-T87-17):** Unlock's Cancel swapped for Reinstate's Cancel (both say 'Cancel', so this row is equivalent).

### 5.2 Predicted survivors and equivalent row

- **TR-T87-18 predicted survivor:** ADMIN's unlock 409 line is unreachable because the server never sends 409 for unlock; no ADMIN case drives it.
- **TR-T87-19 predicted survivor:** COMPLIANCE's 401 branch (`finish(null)`) is not driven by any test (OQ-T85-4).
- **TR-T87-17 equivalent:** swapping ADMIN Unlock's Cancel key for Reinstate's Cancel key produces an identical screen because both keys evaluate to "Cancel". This is a design error in the row, recorded by the author, not a failure of the tests.

### 5.3 Independent run: 18 / 21 regressions killed

The independent run reports 21 regressions, of which 18 were killed. The three surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T87-17 | own | SURVIVED | **Equivalent**: swapping ADMIN Unlock's Cancel key for Reinstate's Cancel key produces no observable change because both keys evaluate to "Cancel". This is a design error in the row, recorded by the author, not a test gap. |
| TR-T87-18 | survivor | SURVIVED | **Predicted survivor**: ADMIN's 409 line is unreachable because the server never sends 409 for unlock. |
| TR-T87-19 | survivor | SURVIVED | **Predicted survivor**: COMPLIANCE's 401 branch (`finish(null)`) is not driven by any test (OQ-T85-4). |

Excluding the two predicted survivors and the one equivalent row, **all 18 killable regressions are killed**. The canary was killed and no rows were broken.

### 5.4 One disagreement, explained

The harness flags TR-T87-17 as a disagreement because it was labelled `own` but survived. Because the mutation is observably equivalent, this is correctly classified as a row defect, not a suite defect. The independent run therefore confirms the Phase 7 assessment.

## 6 · Conclusion

T87's implementation cleanly completes the R27 account-operation set. ADMIN gets Unlock in the restore group; COMPLIANCE appends Unlock to its action table. The success copy is stateless and true regardless of prior lock state, and a dedicated test holds that decision. All invariants are preserved: literal calls per module, COMPLIANCE body unread, one guard per surface. The named suite is comprehensive and the whole suite remains green at 2946 / 2946.

**Recommended verdict: accept the implementation. The two predicted survivors and one equivalent row are documented and harmless.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 2946 / 2946 |
| **Harness (independent run)** | 18 / 21 regressions killed, canary killed, 2 predicted survivors, 1 equivalent row, 0 broken |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
