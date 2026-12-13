<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T85 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T85 — `adminSuspendAccount` (`tasks.md:157`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | **23 / 23 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2900 / 2900 passed**, 69 files |
| `python3 -I .ai/prompts/frontend/T85/artifacts/07-mutation-harness.py` | **31 / 32 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite count is 2900 / 2900, up by 23 tests from the T84 baseline of 2877, which matches the new T85 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx` (ADMIN surface)

- `ActionName` now includes `'suspend'`.
- `ACTION_ORDER` is `['activate', 'suspend', 'delete']`.
- `OFFERED['suspend']` is `(shown) => shown.status !== 'SUSPENDED' && shown.status !== 'DELETED'`.
- New `KEYS['suspend']` with ten catalogue keys for the step, busy, success, and four failure lines.
- A new `suspend` branch in `confirmAction` sends `POST /admin/accounts/{accountUuid}/suspend` with `parseAs: 'stream'` and **reads the 200 body** to update the shown account to `SUSPENDED`.

### 2.2 `ComplianceAccountActions.tsx` (COMPLIANCE surface)

- New component in `features/admin/`.
- Takes an account ID, validates it with the shared `isValidUuid` helper.
- Opens a confirmation step, then sends `POST /admin/accounts/{accountUuid}/suspend` with `parseAs: 'stream'`.
- **Never reads the 200 body**; only checks `response.status === 200`.
- Reports outcomes naming only the UUID, never the account's email or status.
- Busy state guards both `submit()` and `confirm()`.

### 2.3 `AdminScreen.tsx` (role routing)

- Renders `AccountLookup` when `isAdmin` is true.
- Renders `ComplianceAccountActions` when `isCompliance && !isAdmin`.
- So ADMIN wins when both roles are present; COMPLIANCE-only sees the ID form.

### 2.4 Shared helper `accountUuid.ts`

- `UUID_RE` and `isValidUuid` extracted from `AccountLookup.tsx` for use by both surfaces.

### 2.5 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` now lists the new `POST` suspend row for `AccountLookup.tsx` as a `reader` and for `ComplianceAccountActions.tsx` as a `non-reader`.
- `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` (T56 pin) updated to expect exactly two admin modules, three paths in `AccountLookup.tsx`, and one path in `ComplianceAccountActions.tsx`.

## 3 · Test manifest

The named suite contains **23 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 6 | Role matrix (ADMIN, COMPLIANCE, ADMIN+COMPLIANCE); Suspend availability across all five status values; action order |
| AC2 | 2 | ADMIN sends to the shown account (field changed to B), 200 updates status to SUSPENDED and withdraws Suspend, keeps Delete, 409 is its own line |
| AC3 | 4 | COMPLIANCE step names the original ID, 200 body not parsed or rendered, Cancel sends nothing and returns focus, invalid ID refused |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 1 | COMPLIANCE busy state ignores new input and the late line names the original ID |
| AC6 | 2 | No catalogue key name leaks; T85 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 Literal admin calls stay in two modules

Both `AccountLookup.tsx` and `ComplianceAccountActions.tsx` contain their own literal `POST '/admin/accounts/{accountUuid}/suspend'`. This keeps the T56 pin and client census meaningful.

### 4.2 COMPLIANCE never reads the 200 body

The implementation explicitly branches on `response.status === 200` without parsing. The test spies `Response.prototype.json` and `Response.prototype.text` to prove it.

### 4.3 ADMIN reads the 200 body for state update

The suspend branch in `AccountLookup.tsx` clones and parses the response to update the shown account, just like the activate branch. This justifies its `reader` / `streams: true` census row.

### 4.4 Focus management follows the established pattern

- Step opens → focus moves to Cancel.
- Cancel → focus returns to the action/submit button.
- Outcome arrives → focus moves to the live-region line.

### 4.5 Busy guard covers both entry and confirmation

`inFlight.current` is checked in both `submit()` and `confirm()`, so a late reply cannot overwrite a newer state.

## 5 · Deviations and open questions from self-review

| Self-review item | Status |
|---|---|
| `AdminScreen.tsx` comment says "COMPLIANCE sees only the shell" but code now renders `ComplianceAccountActions` | The comment is stale; COMPLIANCE sees the ID form, not the shell alone. This should be updated before freeze. |
| `LOOKUP_STATUS` in `AccountLookup.tsx` still named for lookup only | Harmless; no action needed. |
| No shared rendering component extracted | Acceptable per Phase 3 decision: share only UUID validation and outcome types. |

## 6 · Harness review

### 6.1 Independent run: 31 / 32 regressions killed

The harness covers:

- **Role routing (TR-T85-1 to -3, -28):** COMPLIANCE form rendered, ADMIN wins, COMPLIANCE not given lookup, ADMIN-only not given ID form.
- **Availability (TR-T85-4 to -7, -29, -30):** Suspend in every state, on SUSPENDED, on DELETED, after Delete, never offered, withheld from LOCKED.
- **ADMIN routing and body (TR-T85-8, -9):** Suspend sends to activate path, 200 body not read so status stays.
- **COMPLIANCE semantics (TR-T85-10 to -14, -16, -17, -23, -24, -26, -32, -33):** Confirm acts on field, 200 body parsed, submit while busy, invalid entry while busy, no guard on confirm, 404/409/403 mis-mapping, transport reports nothing, invalid ID opens step, success as may-not-have, 500 as conflict, missing key.
- **Focus and busy UX (TR-T85-18 to -22, -25):** outcome focus, step focus, Cancel focus, busy attribute, busy line.

### 6.2 Predicted survivor

TR-T85-27 removes the COMPLIANCE 401 branch (`finish(null)`). No test drives a 401, so it survives as predicted.

### 6.3 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 6.4 The canary is live

TR-T85-1 removes `ComplianceAccountActions` from the COMPLIANCE surface. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 7 · Conclusion

T85's implementation cleanly separates the ADMIN and COMPLIANCE surfaces while sharing only the UUID validation helper. The literal API calls remain in two production modules, satisfying the census and T56 pin. The named suite covers all six acceptance criteria, and the whole suite remains green at 2900 / 2900.

**Recommended verdict: accept the implementation. Minor cleanup needed: refresh the stale `AdminScreen.tsx` comment to describe COMPLIANCE's ID form.**

---

| | |
|---|---|
| **Named suite** | 23 / 23 |
| **Whole suite** | 2900 / 2900 |
| **Harness (independent run)** | 31 / 32 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
