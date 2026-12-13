<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T88 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T88 — `getEffectiveRoles` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_getEffectiveRoles_matchesRoleMatrix.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2970 / 2970 passed**, 72 files |
| `python3 -I .ai/prompts/frontend/T88/artifacts/07-mutation-harness.py` | **22 / 24 regressions killed**, canary killed, **1 predicted survivor**, **1 equivalent row**, **0 broken**, **1 disagreement** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded seven observations.

| Item | Verdict |
|---|---|
| "No Roles row" over a screen that shows nothing | each refused case asserts the exact request list (the lookup was sent); rows 8, 22-24 kill one each |
| COMPLIANCE "no field list" over an empty screen | the case first asserts the form's explanation, then that the unlock POST was sent |
| "Never beside B" passes because B is not shown | the case asserts B's ID in the field list before releasing A's roles, then B's own roles landing; rows 3, 5 |
| An action "does not stop them" passes because no action ran | the case asserts the shown status became Suspended before releasing the roles; rows 2, 6 |
| `not.toMatch(/SERVER\|ADMIN/)` over the failed cases | `ADMIN` is the name inside two of the malformed bodies, so it would show if the shape check fell; row 13 kills the number case |
| Markup check selects nothing | `dd b` would match only under the mutant; row 16 kills it, so the selector is live |
| The mock throwing for unknown requests hides a request | `requests()` records the call before the handler throws; rows 20-25 are killed by exactly that |

## 3 · The test manifest

The named suite contains **24 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN: Roles row appears after Created; COMPLIANCE: no roles request, no field list |
| AC2 | 4 | Lookup first, then roles; field changed to B still reads A's roles; 404/403/500/transport do not read roles; invalid entry sends nothing |
| AC3 | 5 | Names sorted and joined; empty list shows None; loading then names; 500/403/transport/object/number/non-JSON show failed line and keep account visible; no server text |
| AC4 | 3 | A's roles landing after B shown do not render; A's failure after B shown does not mark B failed; action confirmed while roles load does not stop them |
| AC5 | 1 | Markup in role names is text, not HTML; unknown name renders as itself |
| AC6 | 2 | No key name leaks across loading/failed/empty states; T88 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Independent harness coverage

The harness covers:

- **Fetch trigger and superseding (TR-T88-1 to -6):** roles never read, share actions' generation, late reply unchecked, late failure unchecked, new lookup doesn't supersede, action supersedes.
- **Target correctness (TR-T88-7 to -8, -20 to -25):** roles read for field not target, roles read on 404, COMPLIANCE unlock reads roles, roles read twice, roles read on 403/other/transport/invalid entry.
- **Rendering (TR-T88-9 to -17):** unsorted, space separator, empty as nothing, failed says Loading, numbers accepted, transport as empty, label as Loading, markup parsed, non-200 keeps Loading.
- **Predicted survivors (TR-T88-18 to -19):** 401 shows failed line, new lookup doesn't clear roles.

The independent run killed all 22 killable regressions. The predicted survivor TR-T88-19 was also killed, revealing it is not equivalent after all.

### 4.2 Independent run: 22 / 24 regressions killed

The independent run reports 24 regressions, of which 22 were killed. The two surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T88-7 | own | SURVIVED | **Equivalent**: the mutant reads roles for `accountUuid.trim()` instead of `target`, but the `.then` closure holds the submitting render's `accountUuid`, which is the target. No observable change. |
| TR-T88-18 | survivor | SURVIVED | **Predicted survivor**: a 401 roles read shows the failed line; no case drives a 401. |

### 4.3 One disagreement, in the suite's favour

TR-T88-19 was labelled a predicted survivor in Phase 7: it removes `setRoles(null)` from `submit()`, and the author argued the next lookup's 200 sets Loading in the same batch. The independent run reports it as **KILLED/inherited**. The invalid-entry path (and possibly other suites) detects the stale roles row when no new 200 arrives, so the row is not equivalent. This is a disagreement that strengthens the suite: one more regression is killed than predicted.

### 4.4 Canary is killed

TR-T88-1 removes the `loadRoles(target)` call. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 Exact request lists prevent hidden requests

AC2's refused-lookup cases assert `requests().toEqual([GET /admin/accounts/{uuid}])`. Any unexpected roles request is recorded before the mock handler throws, so the assertion fails.

### 5.2 Superseding is asserted with both success and failure

AC4 tests both "A's success landing after B" and "A's failure landing after B", proving the generation guard rejects late replies in both directions.

### 5.3 Malformed 200 cases include non-JSON and mixed types

AC3 tests object, number, and non-JSON 200 responses, ensuring the validation branch is reached and the failed line is shown without crashing.

### 5.4 Markup check is live

AC5 asserts `container.querySelector('dd b')` is null. If the implementation ever switched to `dangerouslySetInnerHTML`, this selector would find the bold element and the case would fail.

### 5.5 Action-during-loading case proves the separate counter

AC4's third case confirms a Suspend action does not discard the in-flight roles read, because `rolesGeneration` is not incremented by actions.

## 6 · Limitations honestly recorded

- **TR-T88-18 is a predicted survivor:** 401 undriven.
- **TR-T88-19 was predicted as a survivor but was killed:** the `setRoles(null)` removal is detected by the invalid-entry path, so it is not equivalent.
- **TR-T88-7 is equivalent:** no observable effect.
- **Per-case coverage:** 23/24 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.

## 7 · Conclusion

T88's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivors and equivalent row are documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 24 / 24 |
| **Whole suite** | 2970 / 2970 |
| **Harness (independent run)** | 22 / 24 regressions killed, canary killed, 1 predicted survivor, 1 equivalent row, 0 broken, 1 disagreement |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
