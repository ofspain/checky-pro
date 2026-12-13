<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T89 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T89 — `assignRole` (`tasks.md:161`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_assignRole_matchesRoleMatrix.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3005 / 3005 passed**, 73 files |
| `python3 -I .ai/prompts/frontend/T89/artifacts/07-mutation-harness.py` | **39 / 40 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite count is 3005 / 3005, up by 35 tests from the T88 baseline of 2970, which matches the new T89 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx`

- Added `assignRole` to `ActionName` and `ACTION_ORDER`/`OFFERED`/`KEYS`/`MESSAGE_ID`.
- Added `roleName`, `pendingRoleName`, and `roleNameRefused` state for the field and snapshot.
- Added `UNSENDABLE_ROLE_NAME` regex (`/[/\\%;]/`) plus `.`/`..`/length checks to refuse names the server cannot take in a path (some would return 401 and sign the admin out).
- `openAssign()` snapshots `roleName.trim()` into `pendingRoleName` if sendable, otherwise sets the refusal line.
- `confirmAction` accepts an optional `role` parameter and dispatches `assignRole` to `POST '/admin/accounts/{accountUuid}/roles/{roleName}'` with `parseAs: 'stream'`.
- On a 204 (or any non-401 failure), `finish` calls `loadRoles(target)` to re-read the roles row; the account itself stays visible.
- `loadRoles` now bumps `rolesGeneration.current` at the start of every call, so a pre-assignment roles reply cannot overwrite the re-read.
- A new lookup clears `roleName` and `roleNameRefused`.

### 2.2 `ComplianceAccountActions.tsx`

- Unchanged. COMPLIANCE never sees the lookup and therefore never reaches `assignRole`.

### 2.3 Catalogue additions

- `admin.assignRoleLabel`, `admin.assignRoleAction`, `admin.assignRoleConfirmMessage`, `admin.assignRoleCancelAction`, `admin.assignRoleConfirmAction`, `admin.assignRoleSubmitting`, `admin.assignRoleSucceededMessage`, `admin.assignRoleNotFoundMessage`, `admin.assignRoleForbiddenMessage`, `admin.assignRoleConflictMessage`, `admin.assignRoleFailedMessage`, `admin.assignRoleNameRefused`.

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with a non-reader row for `AccountLookup.tsx` POST `/admin/accounts/{accountUuid}/roles/{roleName}`.
- `AdminScreen.tsx` is referenced by the harness for the COMPLIANCE absence row.

## 3 · Test manifest

The named suite contains **35 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees field+Assign on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no lookup, field, Assign, or requests |
| AC2 | 4 | Step names role+account; focus on Cancel; Confirm sends snapshotted name; typing after step does not change it; Cancel sends nothing and returns focus; Enter in field is Assign; trimming and case preservation |
| AC3 | 4 | 204 shows holds line, account kept, roles re-read Loading→list; stale pre-assignment roles reply cannot overwrite; busy line during POST; success copy is idempotent |
| AC4 | 5 | 404, 409, 403, 500, transport each show their line, keep account, re-read only if role may now be held; no server text |
| AC5 | 4 | Empty/blank/slash/backslash/percent/semicolon/dot/double-dot/65-chars refused locally; 64-chars/dot-inside/?#+ sendable; space and é encoded; refusal clears step and vice versa |
| AC6 | 4 | One action in flight blocks others both ways; new lookup supersedes Assign and clears field; no catalogue key names leak; T89 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 `loadRoles` now takes a new generation on every call

This directly addresses the Phase 3 challenge (finding 2.1). Every invocation of `loadRoles` increments `rolesGeneration`, so late replies from earlier reads are discarded. This is correct for T89 because assignRole changes roles.

### 4.2 Local refusal of path-unsafe role names

The implementation refuses names containing `/`, `\`, `%`, `;`, exactly `.` or `..`, or longer than 64 characters. The self-review notes some of these would cause a 401 and sign the admin out. The tests verify each refused case sends nothing and shows the refusal line.

### 4.3 Snapshot at Assign

`pendingRoleName` is captured in `openAssign()` and used by Confirm. Editing the field after the step opens does not change what is sent, satisfying AC2.

### 4.4 Idempotent success copy

`assignRoleSucceededMessage` reads "Account {{accountUuid}} holds the role {{roleName}}.", which is true whether or not the role was already held. This matches the 204 idempotence measured by the author.

### 4.5 One-in-flight shared guard

`openAssign()` checks `actionInFlight.current`, and `confirmAction()` sets it. The tests confirm that while Assign is out, other actions cannot open, and while another action is out, Assign cannot open.

## 5 · Deviations from the frozen brief

None observed in the implementation. The design challenge's concerns about `rolesGeneration` bumping and path encoding are both addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 39 / 39 killable regressions killed

The harness covers:

- **Availability (TR-T89-1 to -2, -38 to -39):** Assign offered nowhere, offered on DELETED, offered only on ACTIVE, not offered on ACTIVE.
- **Snapshot and field behaviour (TR-T89-3 to -6, -13, -24 to -25, -28):** Confirm sends live field, step follows live field, not trimmed, upper-cased, lookup leaves name in field, refusal leaves step open, sendable name leaves refusal, Enter does nothing.
- **Response handling (TR-T89-7 to -11):** 204 not success, no re-read after 204, no re-read after failed, re-read after every answer, assign outcome clears account.
- **Roles generation (TR-T89-12):** loadRoles takes no new generation.
- **Sendability bounds (TR-T89-14 to -23):** slash/percent/semicolon/backslash sendable, dot anywhere refused, `.`/`..` sendable, 65 sendable, 64 refused, empty sendable.
- **UI state (TR-T89-26 to -27, -33 to -36):** Assign ignores guard, field not invalid, Cancel returns focus nowhere, busy line is Suspend's, success copy says 'was assigned', refusal line not rendered.
- **Endpoint and copy mapping (TR-T89-29 to -32):** sends to reinstate, 409 shows may-not-hold, 404 shows forbidden, line given no role name.
- **Predicted survivor (TR-T89-37):** 401 shows failure line.

### 6.2 Predicted survivor

- **TR-T89-37 predicted survivor:** a 401 roles read shows the failed line. No case drives a 401.

### 6.3 Independent run: 39 / 40 regressions killed

The independent run reports 40 non-canary regressions, of which 39 were killed. The single surviving row is:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T89-37 | survivor | SURVIVED | **Predicted survivor**: a 401 roles/assign read shows the failed line; no case drives a 401. |

All 39 killable regressions were killed by the named suite. The canary was killed and no rows were broken. There are no disagreements between the independent run and the Phase 7 predictions.

## 7 · Conclusion

T89's implementation cleanly adds the Assign role action to ADMIN's lookup. The key design decision — bumping `rolesGeneration` inside `loadRoles` on every call — prevents stale roles from overwriting the re-read after a successful assignment. The named suite is comprehensive and the whole suite remains green at 3005 / 3005.

**Recommended verdict: accept the implementation. The predicted survivor is documented and harmless.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **Whole suite** | 3005 / 3005 |
| **Harness (independent run)** | 39 / 40 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
